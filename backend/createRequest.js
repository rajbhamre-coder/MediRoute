const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand, PutCommand, UpdateCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { SNSClient, PublishCommand } = require("@aws-sdk/client-sns");

const REGION = process.env.AWS_REGION || "us-east-1";
const client = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(client);
const sns = new SNSClient({ region: REGION });

const REQUESTS_TABLE = process.env.REQUESTS_TABLE || "Requests";
const AMBULANCES_TABLE = process.env.AMBULANCES_TABLE || "Ambulances";
const HOSPITALS_TABLE = process.env.HOSPITALS_TABLE || "Hospitals";
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN || "";

function haversine(lat1, lon1, lat2, lon2) {
  const toRad = x => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,x-demo-key",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Content-Type": "application/json"
  };

  try {
    const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
    const { condition = "heart", userLoc = { lat: 38.8951, lon: -77.0364 }, hospitalId } = body;

    if (!hospitalId) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "hospitalId is required" })
      };
    }

    // 1. Fetch Hospital info
    const hospRes = await ddb.send(new GetCommand({
      TableName: HOSPITALS_TABLE,
      Key: { hospitalId }
    }));
    const hospital = hospRes.Item;
    const hospitalName = hospital ? hospital.name : hospitalId;

    // 2. Scan Ambulances and find nearest AVAILABLE ambulance
    const ambData = await ddb.send(new ScanCommand({ TableName: AMBULANCES_TABLE }));
    const ambulances = ambData.Items || [];
    const availableAmbulances = ambulances
      .filter(a => a.status === "AVAILABLE")
      .map(a => ({
        ...a,
        km: haversine(userLoc.lat, userLoc.lon, a.lat, a.lon)
      }))
      .sort((a, b) => a.km - b.km);

    let assignedAmbulance = null;

    // 3. Attempt conditional reservation to prevent double booking
    for (const amb of availableAmbulances) {
      try {
        await ddb.send(new UpdateCommand({
          TableName: AMBULANCES_TABLE,
          Key: { ambulanceId: amb.ambulanceId },
          UpdateExpression: "SET #s = :busy",
          ConditionExpression: "#s = :avail",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: {
            ":busy": "BUSY",
            ":avail": "AVAILABLE"
          }
        }));
        assignedAmbulance = amb;
        break; // Successfully booked
      } catch (err) {
        // Someone else grabbed it right now; try the next nearest
        console.warn(`Ambulance ${amb.ambulanceId} contested, trying next...`);
      }
    }

    // 4. Create Emergency Request Record with 24-hour TTL
    const requestId = "REQ-" + Math.floor(100000 + Math.random() * 900000);
    const now = new Date().toISOString();
    const ttl = Math.floor(Date.now() / 1000) + (24 * 60 * 60);

    const etaHospitalMin = hospital ? Math.max(1, Math.round((haversine(userLoc.lat, userLoc.lon, hospital.lat, hospital.lon) / 30) * 60)) : 10;
    const etaAmbulanceMin = assignedAmbulance ? Math.max(1, Math.round((assignedAmbulance.km / 30) * 60)) : null;

    const requestItem = {
      requestId,
      condition,
      userLoc,
      hospitalId,
      hospitalName,
      ambulanceId: assignedAmbulance ? assignedAmbulance.ambulanceId : null,
      ambulanceInfo: assignedAmbulance ? {
        operator: assignedAmbulance.operator,
        phone: assignedAmbulance.phone,
        type: assignedAmbulance.type,
        etaMin: etaAmbulanceMin
      } : null,
      status: "ALERTED",
      hospitalEtaMin: etaHospitalMin,
      createdAt: now,
      ttl
    };

    await ddb.send(new PutCommand({
      TableName: REQUESTS_TABLE,
      Item: requestItem
    }));

    // 5. Send SNS Alert (Email to Hospital)
    if (SNS_TOPIC_ARN) {
      try {
        const message = `[MEDIROUTE PRE-ARRIVAL ALERT]\n` +
          `Incoming Patient: ${condition.toUpperCase()}\n` +
          `Destination: ${hospitalName}\n` +
          `Estimated Patient ETA: ${etaHospitalMin} minutes\n` +
          `Assigned Ambulance: ${assignedAmbulance ? assignedAmbulance.operator + " (" + assignedAmbulance.ambulanceId + ")" : "None assigned"}\n` +
          `Request ID: ${requestId}\n` +
          `Timestamp: ${now}\n\nPlease have the emergency bay and specialists ready.`;

        await sns.send(new PublishCommand({
          TopicArn: SNS_TOPIC_ARN,
          Subject: `EMERGENCY ALERT: Incoming ${condition.toUpperCase()} to ${hospitalName}`,
          Message: message
        }));
      } catch (snsErr) {
        console.error("SNS Publish warning:", snsErr);
      }
    }

    return {
      statusCode: 201,
      headers,
      body: JSON.stringify(requestItem)
    };
  } catch (err) {
    console.error("createRequest error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
