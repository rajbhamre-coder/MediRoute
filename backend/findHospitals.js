const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" });
const ddb = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.HOSPITALS_TABLE || "Hospitals";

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
    "Access-Control-Allow-Methods": "GET,OPTIONS",
    "Content-Type": "application/json"
  };

  try {
    const q = event.queryStringParameters || {};
    const lat = parseFloat(q.lat) || 38.8951; // default near DC/Virginia (us-east-1)
    const lon = parseFloat(q.lon) || -77.0364;
    const condKey = (q.condition || "heart").toLowerCase();
    const need = CONDITIONS[condKey] || CONDITIONS.other;

    const data = await ddb.send(new ScanCommand({ TableName: TABLE_NAME }));
    const hospitals = data.Items || [];

    const processed = hospitals.map(h => {
      const why = [];
      const caps = Array.isArray(h.capabilities) ? h.capabilities : [];
      const docs = h.doctors || {};
      const beds = h.beds || {};

      if (!caps.includes(need.cap)) {
        why.push(`no ${need.cap.replace("_", " ")} capability`);
      }
      if (!docs[need.doc]) {
        why.push(`no ${need.doc} on duty`);
      }
      if ((beds[need.bed] || 0) <= 0) {
        why.push(`no free ${need.bed} beds`);
      }

      const km = haversine(lat, lon, h.lat, h.lon);
      const etaMin = Math.max(1, Math.round((km / 30) * 60)); // assumed 30 km/h in city traffic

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
  } catch (err) {
    console.error("findHospitals error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
