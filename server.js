const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");
const awsApi = require("./backend/awsApi");

const PORT = process.env.PORT || 3000;
const DEMO_KEY = process.env.DEMO_KEY || "demo-key";
const FRONTEND_DIR = path.join(__dirname, "frontend");
const USE_AWS_GATEWAY = process.env.USE_AWS_GATEWAY !== "false"; // Default true: route API calls through live AWS

// Fallback In-Memory Database (matches AWS DynamoDB schema when offline)
const DB = {
  hospitals: [
    {
      hospitalId: "H-101",
      name: "Sydney Royal Heart & Trauma Hospital",
      phone: "+61-2-9515-6111",
      lat: -33.8899,
      lon: 151.1829,
      capabilities: ["cath_lab", "trauma", "ot", "er"],
      doctors: { cardiologist: true, surgeon: true, physician: true },
      beds: { icu: 4, trauma: 2, general: 12 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H-102",
      name: "St Vincent Emergency & Surgical Centre",
      phone: "+61-2-8382-1111",
      lat: -33.8795,
      lon: 151.2215,
      capabilities: ["trauma", "er"],
      doctors: { cardiologist: false, surgeon: true, physician: true },
      beds: { icu: 0, trauma: 5, general: 10 },
      lastUpdated: new Date().toISOString()
    }
  ],
  ambulances: [
    {
      ambulanceId: "AMB-01",
      operator: "Metro Care Advanced Life Support",
      type: "ALS",
      lat: -33.8850,
      lon: 151.2050,
      status: "AVAILABLE",
      phone: "+61-2-9555-0901"
    },
    {
      ambulanceId: "AMB-02",
      operator: "RapidAid Basic Emergency Van",
      type: "BLS",
      lat: -33.8750,
      lon: 151.2150,
      status: "AVAILABLE",
      phone: "+61-2-9555-0902"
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

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Global CORS Headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,x-demo-key,Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");

  if (method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  // --- API ROUTE 0: AWS API HEALTH CHECK ---
  if (method === "GET" && pathname === "/api/aws/status") {
    try {
      const data = await awsApi.getHospitals(-33.8688, 151.2093, "heart");
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        status: "CONNECTED",
        gatewayUrl: awsApi.getApiUrl(),
        hospitalsCount: (data.hospitals || []).length
      }));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        status: "ERROR",
        gatewayUrl: awsApi.getApiUrl(),
        message: err.message
      }));
    }
  }

  // --- API ROUTE 1: GET /hospitals ---
  if (method === "GET" && (pathname === "/hospitals" || pathname === "/api/hospitals")) {
    const lat = parseFloat(parsedUrl.query.lat) || -33.8688;
    const lon = parseFloat(parsedUrl.query.lon) || 151.2093;
    const condKey = (parsedUrl.query.condition || "heart").toLowerCase();

    if (USE_AWS_GATEWAY) {
      try {
        const awsData = await awsApi.getHospitals(lat, lon, condKey);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsData));
      } catch (err) {
        console.warn("⚠️  AWS Gateway fetch failed, using local fallback:", err.message);
      }
    }

    // Local Fallback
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
        bedsFree: h.beds[need.bed] || 0,
        doctorOnDuty: h.doctors[need.doc] ? `${need.doc} on duty` : `No ${need.doc}`,
        eligible: why.length === 0,
        reasons: why
      };
    });

    const eligible = processed.filter(h => h.eligible).sort((a, b) => a.km - b.km);
    const ineligible = processed.filter(h => !h.eligible).sort((a, b) => a.km - b.km);

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ hospitals: [...eligible, ...ineligible] }));
  }

  // --- API ROUTE 2: POST /emergency ---
  if (method === "POST" && (pathname === "/emergency" || pathname === "/api/emergency")) {
    const body = await parseBody(req);

    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.createEmergency(body);
        res.writeHead(201, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway emergency creation failed, using local fallback:", err.message);
      }
    }

    const { condition = "heart", userLoc = { lat: -33.8688, lon: 151.2093 }, hospitalId } = body;
    const hospital = DB.hospitals.find(h => h.hospitalId === hospitalId);
    if (!hospital) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Invalid hospitalId" }));
    }

    const availableAmbs = DB.ambulances
      .filter(a => a.status === "AVAILABLE")
      .map(a => ({ ...a, km: haversine(userLoc.lat, userLoc.lon, a.lat, a.lon) }))
      .sort((a, b) => a.km - b.km);

    let assigned = null;
    if (availableAmbs.length > 0) {
      assigned = availableAmbs[0];
      const targetInDb = DB.ambulances.find(a => a.ambulanceId === assigned.ambulanceId);
      if (targetInDb) targetInDb.status = "BUSY";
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
      ambulance: assigned ? {
        ambulanceId: assigned.ambulanceId,
        operator: assigned.operator,
        phone: assigned.phone,
        type: assigned.type,
        etaMin: etaAmbulanceMin
      } : null,
      status: "ALERTED",
      etaMin: etaHospitalMin,
      createdAt: now
    };

    DB.requests.push(requestItem);
    res.writeHead(201, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(requestItem));
  }

  // --- API ROUTE 3: GET /hospital/{id}/incoming ---
  const incomingMatch = pathname.match(/^\/(?:api\/)?hospital\/([^/]+)\/incoming$/);
  if (method === "GET" && incomingMatch) {
    const hid = incomingMatch[1];
    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.getHospitalIncoming(hid);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway getIncoming failed, using local fallback:", err.message);
      }
    }

    const list = DB.requests
      .filter(r => r.hospitalId === hid && (r.status === "ALERTED" || r.status === "READY"))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ requests: list }));
  }

  // --- API ROUTE 4: PUT /emergency/{id}/ack ---
  const ackMatch = pathname.match(/^\/(?:api\/)?emergency\/([^/]+)\/ack$/);
  if ((method === "PUT" || method === "POST") && ackMatch) {
    const reqId = ackMatch[1];
    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.ackEmergency(reqId);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway ack failed, using local fallback:", err.message);
      }
    }

    const item = DB.requests.find(r => r.requestId === reqId);
    if (item) {
      item.status = "READY";
      item.ackAt = new Date().toISOString();
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(item));
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Request not found" }));
  }

  // --- API ROUTE 5: GET /emergency/{id} ---
  const emgMatch = pathname.match(/^\/(?:api\/)?emergency\/([^/]+)$/);
  if (method === "GET" && emgMatch) {
    const reqId = emgMatch[1];
    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.getEmergency(reqId);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway getEmergency failed, using local fallback:", err.message);
      }
    }

    const item = DB.requests.find(r => r.requestId === reqId);
    if (item) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(item));
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Request not found" }));
  }

  // --- API ROUTE 6: PUT /hospital/{id}/status ---
  const hospStatusMatch = pathname.match(/^\/(?:api\/)?hospital\/([^/]+)\/status$/);
  if (method === "PUT" && hospStatusMatch) {
    const hid = hospStatusMatch[1];
    const body = await parseBody(req);
    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.updateHospitalStatus(hid, body);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway updateHospitalStatus failed, using local fallback:", err.message);
      }
    }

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

  // --- API ROUTE 7: PUT /ambulance/{id}/status ---
  const ambStatusMatch = pathname.match(/^\/(?:api\/)?ambulance\/([^/]+)\/status$/);
  if (method === "PUT" && ambStatusMatch) {
    const ambId = ambStatusMatch[1];
    const body = await parseBody(req);
    if (USE_AWS_GATEWAY) {
      try {
        const awsRes = await awsApi.updateAmbulanceStatus(ambId, body);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(awsRes));
      } catch (err) {
        console.warn("⚠️  AWS Gateway updateAmbulanceStatus failed, using local fallback:", err.message);
      }
    }

    const amb = DB.ambulances.find(a => a.ambulanceId === ambId);
    if (!amb) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Ambulance not found" }));
    }
    if (body.status) amb.status = body.status;
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(amb));
  }

  // --- API ROUTE 8: GET /all-ambulances ---
  if (method === "GET" && (pathname === "/all-ambulances" || pathname === "/api/all-ambulances")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(DB.ambulances));
  }

  // --- STATIC FILE SERVING FOR FRONTEND ---
  let reqPath = pathname;
  if (reqPath === "/") reqPath = "/index.html";

  // Allow /frontend/... or direct /... URLs
  if (reqPath.startsWith("/frontend/")) {
    reqPath = reqPath.slice("/frontend".length);
  }

  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");

  // Check frontend dir first, fallback to root dir (e.g. for images/ or root index.html)
  let filePath = path.join(FRONTEND_DIR, safePath);
  if (!fs.existsSync(filePath)) {
    const rootPath = path.join(__dirname, safePath);
    if (fs.existsSync(rootPath) && fs.statSync(rootPath).isFile()) {
      filePath = rootPath;
    }
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Access-Control-Allow-Origin": "*"
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n❌ Error: Port ${PORT} is already in use by an existing server process.`);
    console.error(`To free port ${PORT}, run this in PowerShell:`);
    console.error(`   Get-Process node | Stop-Process -Force`);
    console.error(`Or run on another port:`);
    console.error(`   $env:PORT=3001; node server.js\n`);
    process.exit(1);
  } else {
    console.error("Server error:", err);
  }
});

server.listen(PORT, () => {
  console.log("===============================================================");
  console.log("🚑  MEDIROUTE SERVER IS RUNNING LIVE");
  console.log(`🌐  Local URL:        http://localhost:${PORT}`);
  console.log(`☁️   AWS API Gateway:  ${awsApi.getApiUrl()}`);
  console.log("===============================================================");
  console.log("");
  console.log("👉 1. PATIENT EMERGENCY PORTAL:    http://localhost:3000/index.html");
  console.log("👉 2. HOSPITAL STAFF DASHBOARD:    http://localhost:3000/hospital.html");
  console.log("👉 3. AMBULANCE FLEET DESK:        http://localhost:3000/ambulance.html");
  console.log("👉 4. AWS API GATEWAY HEALTH:      http://localhost:3000/api/aws/status");
  console.log("");
  console.log("===============================================================");
  console.log("Opening web browser automatically...");

  // Automatically open browser once server is listening
  try {
    const { exec } = require("child_process");
    exec(`start http://localhost:${PORT}/index.html`);
  } catch (_) {}
});
