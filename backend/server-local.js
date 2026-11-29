const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const PORT = process.env.PORT || 3000;
const DEMO_KEY = process.env.DEMO_KEY || "mediroute-demo-2026";

// In-Memory Database (matches DynamoDB us-east-1 schema)
const DB = {
  hospitals: [
    {
      hospitalId: "H-101",
      name: "Virginia Central Heart & Trauma Hospital",
      lat: 38.8816,
      lon: -77.1105,
      phone: "+1-703-555-0101",
      capabilities: ["cath_lab", "trauma", "ot", "er"],
      doctors: { cardiologist: true, surgeon: true, physician: true },
      beds: { icu: 4, trauma: 2, general: 12 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H-102",
      name: "Arlington Surgical & Emergency Center",
      lat: 38.8951,
      lon: -77.0754,
      phone: "+1-703-555-0102",
      capabilities: ["trauma", "er"],
      doctors: { cardiologist: false, surgeon: true, physician: true },
      beds: { icu: 0, trauma: 5, general: 10 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H-103",
      name: "Potomac Multispeciality Hospital",
      lat: 38.8402,
      lon: -77.0512,
      phone: "+1-703-555-0103",
      capabilities: ["cath_lab", "trauma", "er"],
      doctors: { cardiologist: true, surgeon: false, physician: true },
      beds: { icu: 2, trauma: 1, general: 6 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H-104",
      name: "Metro Urgent Care & Clinic",
      lat: 38.8901,
      lon: -77.1350,
      phone: "+1-703-555-0104",
      capabilities: ["er"],
      doctors: { cardiologist: false, surgeon: false, physician: true },
      beds: { icu: 0, trauma: 0, general: 4 },
      lastUpdated: new Date().toISOString()
    }
  ],

  ambulances: [
    {
      ambulanceId: "AMB-01",
      operator: "Metro Care Advanced Life Support",
      type: "ALS",
      lat: 38.8850,
      lon: -77.0980,
      status: "AVAILABLE",
      phone: "+1-703-555-0901"
    },
    {
      ambulanceId: "AMB-02",
      operator: "RapidAid Basic Emergency Van",
      type: "BLS",
      lat: 38.8920,
      lon: -77.0650,
      status: "AVAILABLE",
      phone: "+1-703-555-0902"
    },
    {
      ambulanceId: "AMB-03",
      operator: "FirstCall Critical Response",
      type: "ALS",
      lat: 38.8780,
      lon: -77.1250,
      status: "BUSY",
      phone: "+1-703-555-0903"
    }
  ],

  requests: []
};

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

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,x-demo-key");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");

  if (method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  // --- API ROUTES ---

  // 1. GET /hospitals?lat&lon&condition
  if (method === "GET" && pathname === "/hospitals") {
    const lat = parseFloat(parsedUrl.query.lat) || 38.8951;
    const lon = parseFloat(parsedUrl.query.lon) || -77.0364;
    const condKey = (parsedUrl.query.condition || "heart").toLowerCase();
    const need = CONDITIONS[condKey] || CONDITIONS.other;

    const processed = DB.hospitals.map(h => {
      const why = [];
      if (!h.capabilities.includes(need.cap)) why.push(`no ${need.cap.replace("_", " ")} capability`);
      if (!h.doctors[need.doc]) why.push(`no ${need.doc} on duty`);
      if ((h.beds[need.bed] || 0) <= 0) why.push(`no free ${need.bed} beds`);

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
        capabilities: h.capabilities,
        doctors: h.doctors,
        beds: h.beds,
        lastUpdated: h.lastUpdated,
        eligible: why.length === 0,
        reasons: why
      };
    });

    const eligible = processed.filter(h => h.eligible).sort((a, b) => a.km - b.km);
    const ineligible = processed.filter(h => !h.eligible).sort((a, b) => a.km - b.km);

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      condition: need,
      userLocation: { lat, lon },
      hospitals: [...eligible, ...ineligible]
    }));
  }

  // 2. POST /emergency
  if (method === "POST" && pathname === "/emergency") {
    const body = await parseBody(req);
    const { condition = "heart", userLoc = { lat: 38.8951, lon: -77.0364 }, hospitalId } = body;

    const hospital = DB.hospitals.find(h => h.hospitalId === hospitalId);
    if (!hospital) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Invalid hospitalId" }));
    }

    // Find nearest AVAILABLE ambulance and conditionally lock it
    const availableAmbs = DB.ambulances
      .filter(a => a.status === "AVAILABLE")
      .map(a => ({ ...a, km: haversine(userLoc.lat, userLoc.lon, a.lat, a.lon) }))
      .sort((a, b) => a.km - b.km);

    let assigned = null;
    if (availableAmbs.length > 0) {
      assigned = availableAmbs[0];
      const targetInDb = DB.ambulances.find(a => a.ambulanceId === assigned.ambulanceId);
      if (targetInDb && targetInDb.status === "AVAILABLE") {
        targetInDb.status = "BUSY";
      }
    }

    const requestId = "REQ-" + Math.floor(100000 + Math.random() * 900000);
    const now = new Date().toISOString();
    const etaHospitalMin = Math.max(1, Math.round((haversine(userLoc.lat, userLoc.lon, hospital.lat, hospital.lon) / 30) * 60));
    const etaAmbulanceMin = assigned ? Math.max(1, Math.round((assigned.km / 30) * 60)) : null;

    const requestItem = {
      requestId,
      condition,
      userLoc,
      hospitalId,
      hospitalName: hospital.name,
      ambulanceId: assigned ? assigned.ambulanceId : null,
      ambulanceInfo: assigned ? {
        operator: assigned.operator,
        phone: assigned.phone,
        type: assigned.type,
        etaMin: etaAmbulanceMin
      } : null,
      status: "ALERTED",
      hospitalEtaMin: etaHospitalMin,
      createdAt: now,
      ttl: Math.floor(Date.now() / 1000) + 86400
    };

    DB.requests.push(requestItem);

    // Mock Amazon SNS Pre-arrival alert
    console.log(`\n📢 [SNS NOTIFICATION SIMULATED - us-east-1]`);
    console.log(`To: hospital-prealert Topic`);
    console.log(`Pre-arrival alert sent to ${hospital.name}: Patient condition '${condition.toUpperCase()}', ETA: ${etaHospitalMin} min.`);
    if (assigned) {
      console.log(`Ambulance Dispatched: ${assigned.operator} (${assigned.ambulanceId}), ETA: ${etaAmbulanceMin} min\n`);
    } else {
      console.log(`No private ambulance available; recommend calling 911.\n`);
    }

    res.writeHead(201, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(requestItem));
  }

  // 3. GET /hospital/{id}/incoming
  const incomingMatch = pathname.match(/^\/hospital\/([^/]+)\/incoming$/);
  if (method === "GET" && incomingMatch) {
    const hid = incomingMatch[1];
    const list = DB.requests
      .filter(r => r.hospitalId === hid && (r.status === "ALERTED" || r.status === "READY"))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(list));
  }

  // 4. PUT /emergency/{id}/ack
  const ackMatch = pathname.match(/^\/emergency\/([^/]+)\/ack$/);
  if ((method === "PUT" || method === "POST") && ackMatch) {
    const reqId = ackMatch[1];
    const item = DB.requests.find(r => r.requestId === reqId);
    if (item) {
      item.status = "READY";
      item.ackAt = new Date().toISOString();
      console.log(`🏥 [HOSPITAL DASHBOARD] Staff acknowledged Request ${reqId}: STATUS IS READY!`);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(item));
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Request not found" }));
    }
  }

  // 5. GET /emergency/{id}
  const emgMatch = pathname.match(/^\/emergency\/([^/]+)$/);
  if (method === "GET" && emgMatch) {
    const reqId = emgMatch[1];
    const item = DB.requests.find(r => r.requestId === reqId);
    if (item) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(item));
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Request not found" }));
    }
  }

  // 6. PUT /hospital/{id}/status
  const hospStatusMatch = pathname.match(/^\/hospital\/([^/]+)\/status$/);
  if (method === "PUT" && hospStatusMatch) {
    const hid = hospStatusMatch[1];
    const demoKey = req.headers["x-demo-key"];
    if (demoKey !== DEMO_KEY) {
      res.writeHead(401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Unauthorized: Invalid or missing x-demo-key" }));
    }

    const body = await parseBody(req);
    const hospital = DB.hospitals.find(h => h.hospitalId === hid);
    if (!hospital) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Hospital not found" }));
    }

    if (body.beds) hospital.beds = { ...hospital.beds, ...body.beds };
    if (body.doctors) hospital.doctors = { ...hospital.doctors, ...body.doctors };
    hospital.lastUpdated = new Date().toISOString();

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(hospital));
  }

  // 7. PUT /ambulance/{id}/status
  const ambStatusMatch = pathname.match(/^\/ambulance\/([^/]+)\/status$/);
  if (method === "PUT" && ambStatusMatch) {
    const ambId = ambStatusMatch[1];
    const demoKey = req.headers["x-demo-key"];
    if (demoKey !== DEMO_KEY) {
      res.writeHead(401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Unauthorized: Invalid or missing x-demo-key" }));
    }

    const body = await parseBody(req);
    const amb = DB.ambulances.find(a => a.ambulanceId === ambId);
    if (!amb) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Ambulance not found" }));
    }

    if (body.status) amb.status = body.status;
    if (body.lat !== undefined && body.lon !== undefined) {
      amb.lat = Number(body.lat);
      amb.lon = Number(body.lon);
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(amb));
  }

  // 8. GET /all-ambulances (Helper for Ambulance desk)
  if (method === "GET" && pathname === "/all-ambulances") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(DB.ambulances));
  }

  // --- STATIC FILE SERVING FOR FRONTEND ---
  let filePath = path.join(__dirname, "public", pathname === "/" ? "index.html" : pathname);
  if (!path.extname(filePath)) filePath += ".html";

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("404 Not Found");
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "text/javascript",
      ".json": "application/json",
      ".png": "image/png"
    };

    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "text/plain" });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`======================================================`);
  console.log(`🏥 MediRoute Local Prototype Server (Region: us-east-1)`);
  console.log(`======================================================`);
  console.log(`- Running locally at: http://localhost:${PORT}`);
  console.log(`- Patient View:       http://localhost:${PORT}/index.html`);
  console.log(`- Hospital Dashboard: http://localhost:${PORT}/hospital.html`);
  console.log(`- Ambulance Desk:     http://localhost:${PORT}/ambulance.html`);
  console.log(`- Demo Key (Auth):    ${DEMO_KEY}`);
  console.log(`======================================================\n`);
});
