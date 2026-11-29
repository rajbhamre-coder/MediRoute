const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand, PutCommand, UpdateCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { SNSClient, PublishCommand } = require("@aws-sdk/client-sns");

const REGION = process.env.AWS_REGION || "us-east-1";
const client = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(client);
const sns = new SNSClient({ region: REGION });

const HOSPITALS_TABLE = process.env.HOSPITALS_TABLE || "Hospitals";
const AMBULANCES_TABLE = process.env.AMBULANCES_TABLE || "Ambulances";
const REQUESTS_TABLE = process.env.REQUESTS_TABLE || "Requests";
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN || "";
const DEMO_KEY = process.env.DEMO_KEY || "mediroute-demo-2026";

const CONDITIONS = {
  heart: { cap: "cath_lab", doc: "cardiologist", bed: "icu", name: "Heart attack" },
  trauma: { cap: "trauma", doc: "surgeon", bed: "trauma", name: "Accident / surgery" },
  other: { cap: "er", doc: "physician", bed: "general", name: "Other emergency" }
};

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

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,x-demo-key",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Content-Type": "application/json"
  };

  const method = event.requestContext?.http?.method || event.httpMethod || "GET";
  const path = event.requestContext?.http?.path || event.rawPath || event.path || "/";

  if (method === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  try {
    // 1. GET /hospitals
    if (method === "GET" && path.endsWith("/hospitals")) {
      const q = event.queryStringParameters || {};
      const lat = parseFloat(q.lat) || 38.8951;
      const lon = parseFloat(q.lon) || -77.0364;
      const condKey = (q.condition || "heart").toLowerCase();
      const need = CONDITIONS[condKey] || CONDITIONS.other;

      const data = await ddb.send(new ScanCommand({ TableName: HOSPITALS_TABLE }));
      const hospitals = data.Items || [];

      const processed = hospitals.map(h => {
        const why = [];
        const caps = Array.isArray(h.capabilities) ? h.capabilities : [];
        const docs = h.doctors || {};
        const beds = h.beds || {};

        if (!caps.includes(need.cap)) why.push(`no ${need.cap.replace("_", " ")} capability`);
        if (!docs[need.doc]) why.push(`no ${need.doc} on duty`);
        if ((beds[need.bed] || 0) <= 0) why.push(`no free ${need.bed} beds`);

        const km = haversine(lat, lon, h.lat, h.lon);
        const etaMin = Math.max(1, Math.round((km / 30) * 60));

        return {
          hospitalId: h.hospitalId,
          name: h.name,
          phone: h.phone,
          lat: h.lat,
          lon: h.lon,
          km,
          etaMin,
          capabilities: caps,
          doctors: docs,
          beds,
          lastUpdated: h.lastUpdated,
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
          condition: need,
          userLocation: { lat, lon },
          hospitals: [...eligible, ...ineligible]
        })
      };
    }

    // 2. POST /emergency
    if (method === "POST" && path.endsWith("/emergency")) {
      const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
      const { condition = "heart", userLoc = { lat: 38.8951, lon: -77.0364 }, hospitalId } = body;

      const hospRes = await ddb.send(new GetCommand({
        TableName: HOSPITALS_TABLE,
        Key: { hospitalId }
      }));
      const hospital = hospRes.Item;
      const hospitalName = hospital ? hospital.name : hospitalId;

      const ambData = await ddb.send(new ScanCommand({ TableName: AMBULANCES_TABLE }));
      const ambulances = ambData.Items || [];
      const availableAmbulances = ambulances
        .filter(a => a.status === "AVAILABLE")
        .map(a => ({ ...a, km: haversine(userLoc.lat, userLoc.lon, a.lat, a.lon) }))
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

      const requestId = "REQ-" + Math.floor(100000 + Math.random() * 900000);
      const now = new Date().toISOString();
      const ttl = Math.floor(Date.now() / 1000) + 86400;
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

      // SNS Publish
      if (SNS_TOPIC_ARN) {
        try {
          const message = `[MEDIROUTE PRE-ARRIVAL ALERT]\n` +
            `Incoming Patient: ${condition.toUpperCase()}\n` +
            `Destination: ${hospitalName}\n` +
            `Patient ETA: ${etaHospitalMin} mins\n` +
            `Ambulance: ${assignedAmbulance ? assignedAmbulance.operator + " (" + assignedAmbulance.ambulanceId + ")" : "None assigned (Call 911)"}\n` +
            `Request ID: ${requestId}\n` +
            `Time: ${now}\n\nPlease prepare emergency bay and specialists.`;

          await sns.send(new PublishCommand({
            TopicArn: SNS_TOPIC_ARN,
            Subject: `🚨 EMERGENCY ALERT: Incoming ${condition.toUpperCase()} to ${hospitalName}`,
            Message: message
          }));
        } catch (snsErr) {
          console.error("SNS publish error:", snsErr);
        }
      }

      return { statusCode: 201, headers, body: JSON.stringify(requestItem) };
    }

    // 3. GET /hospital/{id}/incoming
    if (path.includes("/incoming") && method === "GET") {
      const parts = path.split("/");
      const hid = parts[2];
      const res = await ddb.send(new ScanCommand({
        TableName: REQUESTS_TABLE,
        FilterExpression: "hospitalId = :hid AND #s IN (:s1, :s2)",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":hid": hid, ":s1": "ALERTED", ":s2": "READY" }
      }));
      const incoming = (res.Items || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return { statusCode: 200, headers, body: JSON.stringify(incoming) };
    }

    // 4. PUT /emergency/{id}/ack
    if (path.includes("/ack") && (method === "PUT" || method === "POST")) {
      const parts = path.split("/");
      const reqId = parts[2];
      const result = await ddb.send(new UpdateCommand({
        TableName: REQUESTS_TABLE,
        Key: { requestId: reqId },
        UpdateExpression: "SET #s = :ready, ackAt = :ackTime",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: { ":ready": "READY", ":ackTime": new Date().toISOString() },
        ReturnValues: "ALL_NEW"
      }));
      return { statusCode: 200, headers, body: JSON.stringify(result.Attributes) };
    }

    // 5. GET /emergency/{id}
    if (path.startsWith("/emergency/") && method === "GET") {
      const reqId = path.split("/").pop();
      const res = await ddb.send(new GetCommand({
        TableName: REQUESTS_TABLE,
        Key: { requestId: reqId }
      }));
      if (!res.Item) return { statusCode: 404, headers, body: JSON.stringify({ error: "Not found" }) };
      return { statusCode: 200, headers, body: JSON.stringify(res.Item) };
    }

    // 6. PUT /hospital/{id}/status
    if (path.includes("/hospital/") && path.endsWith("/status") && method === "PUT") {
      const reqHeaders = event.headers || {};
      const key = reqHeaders["x-demo-key"] || reqHeaders["X-Demo-Key"];
      if (key !== DEMO_KEY) return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };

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
      const reqHeaders = event.headers || {};
      const key = reqHeaders["x-demo-key"] || reqHeaders["X-Demo-Key"];
      if (key !== DEMO_KEY) return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };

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
      return { statusCode: 200, headers, body: JSON.stringify(res.Attributes) };
    }

    // 8. GET /all-ambulances
    if (path.endsWith("/all-ambulances") && method === "GET") {
      const data = await ddb.send(new ScanCommand({ TableName: AMBULANCES_TABLE }));
      return { statusCode: 200, headers, body: JSON.stringify(data.Items || []) };
    }

    return { statusCode: 404, headers, body: JSON.stringify({ error: "Not found", path }) };
  } catch (err) {
    console.error("Lambda error:", err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
