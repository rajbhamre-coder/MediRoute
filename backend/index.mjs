import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, PutCommand, UpdateCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const REGION = process.env.AWS_REGION || "ap-southeast-2";
const client = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(client);
const sns = new SNSClient({ region: REGION });

const HOSPITALS_TABLE = process.env.HOSPITALS_TABLE || "Hospitals";
const AMBULANCES_TABLE = process.env.AMBULANCES_TABLE || "Ambulances";
const REQUESTS_TABLE = process.env.REQUESTS_TABLE || "Requests";
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN || "";

function haversine(lat1, lon1, lat2, lon2) {
  const toRad = x => (x * Math.PI) / 180;
  const R = 6371; // km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export const handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,x-demo-key,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Content-Type": "application/json"
  };

  const method = event.requestContext?.http?.method || event.httpMethod || "GET";
  const path = event.requestContext?.http?.path || event.rawPath || event.path || "/";

  if (method === "OPTIONS") return { statusCode: 204, headers, body: "" };

  try {
    // 1. GET /hospitals
    if (method === "GET" && path.endsWith("/hospitals")) {
      const q = event.queryStringParameters || {};
      const lat = parseFloat(q.lat) || -33.8688;
      const lon = parseFloat(q.lon) || 151.2093;
      const condKey = (q.condition || "heart").toLowerCase();

      const data = await ddb.send(new ScanCommand({ TableName: HOSPITALS_TABLE }));
      const hospitals = data.Items || [];

      const processed = hospitals.map(h => {
        const why = [];
        const docs = h.doctors || {};
        const beds = h.beds || {};

        let bedsFree = 0;
        let doctorLabel = "";

        if (condKey === "heart") {
          bedsFree = Number(beds.icu) || 0;
          if (bedsFree <= 0) why.push("No ICU bed free");
          if (!docs.cardiologist) why.push("No cardiologist on duty");
          doctorLabel = docs.cardiologist ? "Cardiologist on duty" : "No cardiologist";
        } else if (condKey === "trauma") {
          bedsFree = Number(beds.trauma) || 0;
          if (bedsFree <= 0) why.push("No trauma bed free");
          if (!docs.surgeon) why.push("No surgeon on duty");
          doctorLabel = docs.surgeon ? "Trauma surgeon on duty" : "No surgeon";
        } else {
          bedsFree = (Number(beds.general) || 0) + (Number(beds.icu) || 0);
          if (bedsFree <= 0) why.push("No emergency bed free");
          if (!docs.physician && !docs.surgeon && !docs.cardiologist) why.push("No physician on duty");
          doctorLabel = docs.physician ? "Emergency physician on duty" : (docs.surgeon || docs.cardiologist ? "Duty specialist available" : "No doctor on duty");
        }

        const km = haversine(lat, lon, h.lat, h.lon);
        const etaMin = Math.max(3, Math.round(km * 2.8 + 2));

        return {
          hospitalId: h.hospitalId,
          name: h.name,
          phone: h.phone || "+61-2-9000-0000",
          lat: h.lat,
          lon: h.lon,
          km,
          etaMin,
          bedsFree,
          doctorOnDuty: doctorLabel,
          lastUpdated: h.lastUpdated || new Date().toISOString(),
          eligible: why.length === 0,
          reasons: why
        };
      });

      const eligible = processed.filter(h => h.eligible).sort((a, b) => a.km - b.km);
      const ineligible = processed.filter(h => !h.eligible).sort((a, b) => a.km - b.km);

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          hospitals: [...eligible, ...ineligible]
        })
      };
    }

    // 2. POST /emergency
    if (method === "POST" && path.endsWith("/emergency")) {
      const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
      const { condition = "heart", hospitalId } = body;
      const lat = parseFloat(body.lat || body.userLoc?.lat) || -33.8688;
      const lon = parseFloat(body.lon || body.userLoc?.lon) || 151.2093;

      const hospRes = await ddb.send(new GetCommand({ TableName: HOSPITALS_TABLE, Key: { hospitalId } }));
      const hospital = hospRes.Item;
      const hospitalName = hospital ? hospital.name : hospitalId;

      const ambData = await ddb.send(new ScanCommand({ TableName: AMBULANCES_TABLE }));
      const ambulances = ambData.Items || [];
      const availableAmbulances = ambulances
        .filter(a => a.status === "AVAILABLE")
        .map(a => ({ ...a, km: haversine(lat, lon, a.lat, a.lon) }))
        .sort((a, b) => a.km - b.km);

      let assignedAmbulance = null;
      for (const amb of availableAmbulances) {
        try {
          await ddb.send(new UpdateCommand({
            TableName: AMBULANCES_TABLE,
            Key: { ambulanceId: amb.ambulanceId },
            UpdateExpression: "SET #s = :busy",
            ConditionExpression: "#s = :avail",
            ExpressionAttributeNames: { "#s": "status" },
            ExpressionAttributeValues: { ":busy": "BUSY", ":avail": "AVAILABLE" }
          }));
          assignedAmbulance = amb;
          break;
        } catch (err) {
          console.warn(`Ambulance ${amb.ambulanceId} contested, trying next...`);
        }
      }

      const requestId = "REQ-" + Math.floor(1000 + Math.random() * 9000);
      const now = new Date().toISOString();
      const ttl = Math.floor(Date.now() / 1000) + 86400;
      const etaHospitalMin = hospital ? Math.max(3, Math.round(haversine(lat, lon, hospital.lat, hospital.lon) * 2.8 + 2)) : 8;
      const etaAmbulanceMin = assignedAmbulance ? Math.max(3, Math.round(assignedAmbulance.km * 2.8 + 2)) : null;

      const ambulanceFormatted = assignedAmbulance ? {
        ambulanceId: assignedAmbulance.ambulanceId,
        operator: assignedAmbulance.operator,
        phone: assignedAmbulance.phone,
        etaMin: etaAmbulanceMin
      } : null;

      const requestItem = {
        requestId,
        hospitalId: hospital ? hospital.hospitalId : hospitalId,
        hospitalName,
        condition,
        etaMin: etaHospitalMin,
        hospitalEtaMin: etaHospitalMin,
        status: "ALERTED",
        ambulance: ambulanceFormatted,
        ambulanceId: assignedAmbulance ? assignedAmbulance.ambulanceId : null,
        ambulanceInfo: ambulanceFormatted,
        userLoc: { lat, lon },
        createdAt: now,
        ttl
      };

      await ddb.send(new PutCommand({ TableName: REQUESTS_TABLE, Item: requestItem }));

      if (SNS_TOPIC_ARN) {
        try {
          const message = `[MEDIROUTE PRE-ARRIVAL ALERT]\n` +
            `Incoming Patient: ${condition.toUpperCase()}\n` +
            `Destination: ${hospitalName}\n` +
            `Patient ETA: ${etaHospitalMin} mins\n` +
            `Ambulance: ${assignedAmbulance ? assignedAmbulance.operator + " (" + assignedAmbulance.ambulanceId + ")" : "None assigned"}\n` +
            `Request ID: ${requestId}\n` +
            `Time: ${now}\n\nPlease prepare emergency bay and specialists.`;

          await sns.send(new PublishCommand({
            TopicArn: SNS_TOPIC_ARN,
            Subject: `🚨 EMERGENCY ALERT: Incoming ${condition.toUpperCase()} to ${hospitalName}`,
            Message: message
          }));
        } catch (snsErr) {
          console.error("SNS error:", snsErr);
        }
      }

      return {
        statusCode: 201,
        headers,
        body: JSON.stringify({
          requestId: requestItem.requestId,
          status: requestItem.status,
          hospitalName: requestItem.hospitalName,
          ambulance: requestItem.ambulance
        })
      };
    }

    // 3. GET /hospital/{id}/incoming
    if (path.includes("/incoming") && method === "GET") {
      const hid = path.split("/")[2];
      const res = await ddb.send(new ScanCommand({
        TableName: REQUESTS_TABLE,
        FilterExpression: "hospitalId = :hid AND #s IN (:s1, :s2)",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":hid": hid, ":s1": "ALERTED", ":s2": "READY" }
      }));
      const incoming = (res.Items || []).map(r => ({
        requestId: r.requestId,
        condition: r.condition,
        etaMin: r.etaMin || r.hospitalEtaMin || 8,
        status: r.status,
        ambulance: r.ambulance || r.ambulanceInfo
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return { statusCode: 200, headers, body: JSON.stringify({ requests: incoming }) };
    }

    // 4. PUT /emergency/{id}/ack
    if (path.includes("/ack") && (method === "PUT" || method === "POST")) {
      const reqId = path.split("/")[2];
      await ddb.send(new UpdateCommand({
        TableName: REQUESTS_TABLE,
        Key: { requestId: reqId },
        UpdateExpression: "SET #s = :ready, ackAt = :ackTime",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":ready": "READY", ":ackTime": new Date().toISOString() },
        ReturnValues: "ALL_NEW"
      }));
      return { statusCode: 200, headers, body: JSON.stringify({ requestId: reqId, status: "READY" }) };
    }

    // 5. GET /emergency/{id}
    if (path.startsWith("/emergency/") && method === "GET") {
      const reqId = path.split("/").pop();
      const res = await ddb.send(new GetCommand({ TableName: REQUESTS_TABLE, Key: { requestId: reqId } }));
      if (!res.Item) return { statusCode: 404, headers, body: JSON.stringify({ error: "Emergency request not found" }) };
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          status: res.Item.status,
          hospitalName: res.Item.hospitalName,
          ambulance: res.Item.ambulance || res.Item.ambulanceInfo
        })
      };
    }

    // 6. PUT /hospital/{id}/status
    if (path.includes("/hospital/") && path.endsWith("/status") && method === "PUT") {
      const hid = path.split("/")[2];
      const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
      const now = new Date().toISOString();

      const parts = ["#lu = :now"];
      const names = { "#lu": "lastUpdated" };
      const values = { ":now": now };

      if (body.beds) { parts.push("#b = :b"); names["#b"] = "beds"; values[":b"] = body.beds; }
      if (body.doctors) { parts.push("#d = :d"); names["#d"] = "doctors"; values[":d"] = body.doctors; }

      const res = await ddb.send(new UpdateCommand({
        TableName: HOSPITALS_TABLE,
        Key: { hospitalId: hid },
        UpdateExpression: "SET " + parts.join(", "),
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: "ALL_NEW"
      }));
      return { statusCode: 200, headers, body: JSON.stringify(res.Attributes) };
    }

    // 7. PUT /ambulance/{id}/status
    if (path.includes("/ambulance/") && path.endsWith("/status") && method === "PUT") {
      const ambId = path.split("/")[2];
      const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});

      const res = await ddb.send(new UpdateCommand({
        TableName: AMBULANCES_TABLE,
        Key: { ambulanceId: ambId },
        UpdateExpression: "SET #s = :status",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":status": body.status },
        ReturnValues: "ALL_NEW"
      }));
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ambulanceId: ambId,
          status: body.status,
          lat: body.lat,
          lon: body.lon
        })
      };
    }

    return { statusCode: 404, headers, body: JSON.stringify({ error: "Endpoint not found: " + path }) };
  } catch (err) {
    console.error("Lambda error:", err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
