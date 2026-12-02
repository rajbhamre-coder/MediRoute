const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");
const awsApi = require("./backend/awsApi");

// Load environment variables from .env if present
function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const k = trimmed.slice(0, eqIdx).trim();
        const v = trimmed.slice(eqIdx + 1).trim();
        process.env[k] = v;
      }
    }
  }
}
loadEnv();

const PORT = process.env.PORT || 3000;
const DEMO_KEY = process.env.DEMO_KEY || "demo-key";
const FRONTEND_DIR = path.join(__dirname, "frontend");
const USE_AWS_GATEWAY = process.env.USE_AWS_GATEWAY === "true"; // Default to Blueprint PDF database

// Complete Hospital Database from MediRoute Blueprint PDF (Pune Region)
const DB = {
  hospitals: [
    {
      hospitalId: "H01",
      name: "Sanjeevani Multispeciality Hospital",
      category: "Multispeciality",
      address: "12 Jangli Maharaj Road, Shivajinagar, Pune 411005",
      phone: "+91 20 5550 0101",
      lat: 18.5308,
      lon: 73.8475,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
      doctors: {
        cardiologist: { name: "Dr. Aarav Menon", available: true },
        general_physician: { name: "Dr. Kavya Rao", available: true },
        emergency: { name: "Dr. Imran Sheikh", available: true },
        surgeon: { name: "Dr. Neha Kulkarni", available: false, reason: "In surgery" },
        neurologist: { name: "Dr. Sunita Iyer", available: true },
        anesthesiologist: { name: "Dr. Vikram Nair", available: true },
        intensivist: { name: "Dr. Ananya Bose", available: true }
      },
      beds: { icu: 4, cardiac_icu: 2, trauma: 3, general: 35, ot: 2 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H02",
      name: "Heartline Cardiac Centre",
      category: "Cardiac Centre",
      address: "4 Prabhat Lane, Deccan, Pune 411004",
      phone: "+91 20 5550 0102",
      lat: 18.5158,
      lon: 73.8412,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
      doctors: {
        cardiologist: { name: "Dr. Meera Joshi", available: true },
        cardiothoracic: { name: "Dr. Arjun Kapoor", available: true },
        emergency: { name: "Dr. Zoya Ansari", available: true },
        anesthesiologist: { name: "Dr. Dev Malhotra", available: true }
      },
      beds: { icu: 2, cardiac_icu: 5, trauma: 0, general: 14, ot: 1 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H03",
      name: "Lifebridge Trauma Centre",
      category: "Trauma Centre",
      address: "88 Airport Avenue, Yerwada, Pune 411006",
      phone: "+91 20 5550 0103",
      lat: 18.5530,
      lon: 73.8870,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "NONE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
      doctors: {
        emergency: { name: "Dr. Karan Bhatia", available: true },
        surgeon: { name: "Dr. Pooja Shetty", available: true },
        anesthesiologist: { name: "Dr. Reema Dsouza", available: true }
      },
      beds: { icu: 3, cardiac_icu: 0, trauma: 6, general: 10, ot: 2 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H05",
      name: "Apex Neuro & Multispeciality Hospital",
      category: "Multispeciality",
      address: "23 Parihar Park Rd, Aundh, Pune 411007",
      phone: "+91 20 5550 0105",
      lat: 18.5590,
      lon: 73.8077,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "NONE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
      doctors: {
        neurologist: { name: "Dr. Anil Menon", available: true },
        neurosurgeon: { name: "Dr. Divya Reddy", available: true },
        emergency: { name: "Dr. Yusuf Khan", available: true },
        intensivist: { name: "Dr. Tanvi Hegde", available: true }
      },
      beds: { icu: 5, cardiac_icu: 0, trauma: 2, general: 18, ot: 2 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H06",
      name: "Riverside Cardiac Institute",
      category: "Cardiac Centre",
      address: "5 MG Marg, Camp, Pune 411001",
      phone: "+91 20 5550 0106",
      lat: 18.5136,
      lon: 73.8800,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "OCCUPIED", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
      doctors: {
        cardiologist: { name: "Dr. Prakash Naidu", available: true },
        intensivist: { name: "Dr. Omkar Wagh", available: true },
        emergency: { name: "Dr. Fiona Pereira", available: true }
      },
      beds: { icu: 1, cardiac_icu: 0, trauma: 0, general: 9, ot: 1 }, // 0 free Cardiac ICU beds (matches PDF)
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H07",
      name: "Metro Trauma & Ortho Centre",
      category: "Trauma Centre",
      address: "61 Magarpatta Chowk, Hadapsar, Pune 411028",
      phone: "+91 20 5550 0107",
      lat: 18.5089,
      lon: 73.9260,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "NONE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
      doctors: {
        emergency: { name: "Dr. Gaurav Lonkar", available: true },
        surgeon: { name: "Dr. Shruti Bapat", available: true },
        orthopedic: { name: "Dr. Tejas Mane", available: true },
        anesthesiologist: { name: "Dr. Alisha Fernandes", available: true }
      },
      beds: { icu: 2, cardiac_icu: 0, trauma: 7, general: 12, ot: 1 },
      lastUpdated: new Date().toISOString()
    },
    {
      hospitalId: "H09",
      name: "Careway Multispeciality Hospital",
      category: "Multispeciality",
      address: "30 Balewadi Circle, Baner, Pune 411045",
      phone: "+91 20 5550 0109",
      lat: 18.5590,
      lon: 73.7868,
      operationalStatus: "OPERATIONAL",
      emergencyDept: true,
      facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
      doctors: {
        cardiologist: { name: "Dr. Siddharth Rane", available: true },
        cardiothoracic: { name: "Dr. Aditi Sabnis", available: true },
        emergency: { name: "Dr. Mohit Arora", available: true },
        surgeon: { name: "Dr. Payal Mehta", available: true },
        neurologist: { name: "Dr. Varun Iyengar", available: false, reason: "BUSY" },
        orthopedic: { name: "Dr. Yash Kothari", available: true },
        intensivist: { name: "Dr. Ethan Pinto", available: true }
      },
      beds: { icu: 6, cardiac_icu: 3, trauma: 4, general: 48, ot: 3 },
      lastUpdated: new Date().toISOString()
    }
  ],

  // Ambulance Fleet from Blueprint PDF (Section 5)
  ambulances: [
    {
      ambulanceId: "A01",
      regNo: "MR-UNIT-0001",
      type: "ALS",
      lat: 18.5230,
      lon: 73.8520,
      currentLocation: "Near Pune Station",
      operator: "H01 Sanjeevani ALS Unit",
      phone: "+91 20 5550 0101",
      status: "AVAILABLE",
      lastGps: "09:58"
    },
    {
      ambulanceId: "A02",
      regNo: "MR-UNIT-0002",
      type: "BLS",
      lat: 18.5167,
      lon: 73.8420,
      currentLocation: "Deccan",
      operator: "H02 Heartline BLS Van",
      phone: "+91 20 5550 0102",
      status: "AVAILABLE",
      lastGps: "09:58"
    },
    {
      ambulanceId: "A03",
      regNo: "MR-UNIT-0003",
      type: "ALS",
      lat: 18.5510,
      lon: 73.8800,
      currentLocation: "Yerwada",
      operator: "H03 Lifebridge ALS Unit",
      phone: "+91 20 5550 0103",
      status: "AVAILABLE",
      lastGps: "09:59"
    },
    {
      ambulanceId: "A04",
      regNo: "MR-UNIT-0004",
      type: "BLS",
      lat: 18.5100,
      lon: 73.8100,
      currentLocation: "Kothrud",
      operator: "H04 Greenfield Basic Van",
      phone: "+91 20 5550 0104",
      status: "AVAILABLE",
      lastGps: "09:57"
    },
    {
      ambulanceId: "A06",
      regNo: "MR-UNIT-0006",
      type: "BLS",
      lat: 18.5150,
      lon: 73.8750,
      currentLocation: "Camp",
      operator: "H06 Riverside Emergency BLS",
      phone: "+91 20 5550 0106",
      status: "AVAILABLE",
      lastGps: "09:56"
    },
    {
      ambulanceId: "A09",
      regNo: "MR-UNIT-0009",
      type: "ALS",
      lat: 18.5570,
      lon: 73.7900,
      currentLocation: "Baner",
      operator: "H09 Careway Critical Response",
      phone: "+91 20 5550 0109",
      status: "AVAILABLE",
      lastGps: "09:58"
    },
    {
      ambulanceId: "A11",
      regNo: "MR-UNIT-0011",
      type: "ALS",
      lat: 18.5290,
      lon: 73.8740,
      currentLocation: "Koregaon Park",
      operator: "SafeWay Ambulance Services (Private ALS)",
      phone: "+91 98220 90011",
      status: "AVAILABLE",
      lastGps: "09:59"
    },
    {
      ambulanceId: "A12",
      regNo: "MR-UNIT-0012",
      type: "BLS",
      lat: 18.5030,
      lon: 73.8560,
      currentLocation: "Swargate",
      operator: "CityCare Transport (Private Basic)",
      phone: "+91 98220 90012",
      status: "AVAILABLE",
      lastGps: "09:58"
    },
    {
      ambulanceId: "A17",
      regNo: "MR-UNIT-0017",
      type: "ALS",
      lat: 18.5185,
      lon: 73.8905,
      currentLocation: "Camp East",
      operator: "H06 Riverside ALS Fleet",
      phone: "+91 20 5550 0106",
      status: "AVAILABLE",
      lastGps: "09:58"
    }
  ],
  requests: []
};

// Haversine Distance (km)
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
  return Math.round(R * c * 100) / 100;
}

// Evaluate Hospital matching per Blueprint PDF Section 4 & 7.1 (supports all 22 emergency conditions)
function evaluateHospital(h, condKey, lat, lon) {
  const why = [];
  let bedsFree = 0;
  let doctorLabel = "";

  const cond = (condKey || "heart").toLowerCase();
  const isMultispeciality = h.category === "Multispeciality";
  const emDoc = h.doctors.emergency;
  const gpDoc = h.doctors.general_physician;
  const sDoc = h.doctors.surgeon;
  const oDoc = h.doctors.orthopedic;
  const nDoc = h.doctors.neurologist;
  const iDoc = h.doctors.intensivist;

  if (cond === "heart" || cond === "cardiac") {
    const doc = h.doctors.cardiologist;
    if (!doc || !doc.available) {
      why.push("No cardiologist available for emergency");
      doctorLabel = "No cardiologist available";
    } else {
      doctorLabel = `${doc.name} (Cardiologist on duty)`;
    }

    const cIcu = Number(h.beds.cardiac_icu) || 0;
    const gIcu = Number(h.beds.icu) || 0;
    bedsFree = cIcu > 0 ? cIcu : gIcu;

    if (cIcu <= 0 && gIcu <= 0) {
      why.push("No cardiac ICU bed available (0 free)");
    }

    if (h.facilities.cath_lab === "OCCUPIED") {
      why.push("Cath lab OCCUPIED");
    }

  } else if (cond === "stroke" || cond === "neuro" || cond === "seizure") {
    if (!nDoc || !nDoc.available) {
      const reason = nDoc?.reason ? `Neurologist not available (${nDoc.reason})` : "No neurologist available for emergency";
      why.push(reason);
      doctorLabel = nDoc?.reason ? `Neurologist (${nDoc.reason})` : "No neurologist";
    } else {
      doctorLabel = `${nDoc.name} (Neurologist on duty)`;
    }

    if (!h.facilities.ct_scan) {
      why.push("No CT scan facility");
    }

    bedsFree = Number(h.beds.icu) || 0;
    if (bedsFree <= 0) {
      why.push("No ICU bed available");
    }

  } else if (cond === "trauma" || cond === "accident") {
    bedsFree = Number(h.beds.trauma) || 0;
    if (bedsFree <= 0) {
      why.push("No trauma bed available");
    }

    if (!sDoc?.available && !emDoc?.available) {
      why.push("No general/trauma surgeon or emergency specialist available");
      doctorLabel = "No trauma specialist";
    } else {
      doctorLabel = sDoc?.available ? `${sDoc.name} (Trauma Surgeon)` : `${emDoc.name} (Emergency Specialist)`;
    }

    if (!h.facilities.blood_bank) {
      why.push("No blood bank facility");
    }

  } else if (cond === "bleeding") {
    bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
    if (bedsFree <= 0) {
      why.push("No trauma or ICU bed available");
    }
    if (!h.facilities.blood_bank) {
      why.push("No blood bank facility");
    }
    if (!h.facilities.emergency_ot) {
      why.push("No emergency operating theatre");
    }
    if (!sDoc?.available && !emDoc?.available) {
      why.push("No surgical or emergency specialist on duty");
      doctorLabel = "No emergency specialist";
    } else {
      doctorLabel = sDoc?.available ? `${sDoc.name} (Surgeon on duty)` : `${emDoc.name} (Emergency Specialist)`;
    }

  } else if (cond === "surgery") {
    bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
    if (bedsFree <= 0) {
      why.push("No surgical / ICU bed available");
    }
    if (!sDoc?.available) {
      const reason = sDoc?.reason ? `Surgeon unavailable (${sDoc.reason})` : "No surgeon available on duty";
      why.push(reason);
      doctorLabel = sDoc?.reason ? `Surgeon (${sDoc.reason})` : "No surgeon on duty";
    } else {
      doctorLabel = `${sDoc.name} (Surgeon on duty)`;
    }
    if (!h.facilities.emergency_ot) {
      why.push("No emergency OT available");
    }
    if (!h.facilities.blood_bank) {
      why.push("No blood bank facility");
    }

  } else if (cond === "pregnancy") {
    bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
    if (!isMultispeciality) {
      why.push("Specialty centre only — requires multispeciality maternity & emergency care");
    }
    if (!h.facilities.emergency_ot) {
      why.push("No emergency operating theatre");
    }
    if (!h.facilities.blood_bank) {
      why.push("No blood bank facility");
    }
    if (bedsFree <= 0) {
      why.push("No general or ICU bed available");
    }
    const doc = gpDoc?.available ? gpDoc : emDoc;
    doctorLabel = doc?.available ? `${doc.name} (Emergency / OB-ER Duty)` : "Emergency specialist on duty";

  } else if (cond === "fracture") {
    bedsFree = Number(h.beds.trauma) || 0;
    if (bedsFree <= 0) {
      why.push("No trauma / orthopedic bed available");
    }
    const orthoOrSurg = oDoc?.available ? oDoc : (sDoc?.available ? sDoc : emDoc);
    if (!orthoOrSurg?.available) {
      why.push("No orthopedic or trauma specialist on duty");
      doctorLabel = "No orthopedic specialist";
    } else {
      doctorLabel = `${orthoOrSurg.name} (Trauma / Ortho Care)`;
    }

  } else if (cond === "head_injury") {
    bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.trauma) || 0);
    if (!h.facilities.ct_scan) {
      why.push("No CT scan facility for head trauma");
    }
    if (bedsFree <= 0) {
      why.push("No ICU or trauma bed available");
    }
    const headDoc = nDoc?.available ? nDoc : (sDoc?.available ? sDoc : emDoc);
    if (!headDoc?.available) {
      why.push("No neuro or trauma specialist on duty");
      doctorLabel = "No neuro/trauma specialist";
    } else {
      doctorLabel = `${headDoc.name} (Neuro / Trauma Duty)`;
    }

  } else if (cond === "burns") {
    bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
    if (bedsFree <= 0) {
      why.push("No trauma or ICU bed available");
    }
    if (!h.facilities.blood_bank) {
      why.push("No blood bank facility");
    }
    const burnDoc = sDoc?.available ? sDoc : emDoc;
    doctorLabel = burnDoc?.available ? `${burnDoc.name} (Emergency / Surgical Care)` : "Emergency physician";

  } else if (cond === "breathing" || cond === "allergy" || cond === "choking" || cond === "poisoning") {
    bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.general) || 0);
    if ((Number(h.beds.icu) || 0) <= 0) {
      why.push("No ICU respiratory / monitoring bed available");
    }
    const doc = iDoc?.available ? iDoc : (emDoc?.available ? emDoc : gpDoc);
    if (!doc?.available) {
      why.push("No emergency or critical care physician on duty");
      doctorLabel = "No emergency specialist";
    } else {
      doctorLabel = `${doc.name} (Emergency / Critical Care)`;
    }

  } else if (cond === "bite") {
    bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.general) || 0);
    if (!h.facilities.blood_bank) {
      why.push("No blood bank / antivenom support");
    }
    if (bedsFree <= 0) {
      why.push("No ICU or emergency bed available");
    }
    const doc = emDoc?.available ? emDoc : gpDoc;
    doctorLabel = doc?.available ? `${doc.name} (Emergency / Toxicology Duty)` : "Duty emergency physician";

  } else if (cond === "kidney") {
    bedsFree = Number(h.beds.icu) || 0;
    if (!isMultispeciality) {
      why.push("Requires multispeciality renal / ICU support");
    }
    if (bedsFree <= 0) {
      why.push("No ICU bed available");
    }
    const doc = iDoc?.available ? iDoc : (gpDoc?.available ? gpDoc : emDoc);
    doctorLabel = doc?.available ? `${doc.name} (Critical Care / Physician)` : "Duty physician";

  } else if (cond === "diabetic" || cond === "pediatric" || cond === "mental_health" || cond === "eye_injury" || cond === "ent") {
    bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
    if (!isMultispeciality) {
      why.push("Specialty cardiac/trauma centre — requires multispeciality hospital");
    }
    if (bedsFree <= 0) {
      why.push("No emergency or general bed available");
    }
    const doc = gpDoc?.available ? gpDoc : emDoc;
    if (!doc?.available) {
      why.push("No physician or emergency specialist on duty");
      doctorLabel = "No physician on duty";
    } else {
      doctorLabel = `${doc.name} (Emergency / Multispeciality Duty)`;
    }

  } else {
    // Not sure / General emergency department
    bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
    if (bedsFree <= 0) {
      why.push("No emergency or general bed available");
    }
    const doc = gpDoc?.available ? gpDoc : emDoc;
    doctorLabel = doc?.available ? `${doc.name} (Emergency Dept Duty)` : "Duty physician available";
  }

  const km = haversine(lat, lon, h.lat, h.lon);
  const etaMin = Math.max(2, Math.round((km / 30) * 60 * 10) / 10);

  return {
    hospitalId: h.hospitalId,
    name: h.name,
    category: h.category,
    address: h.address,
    phone: h.phone,
    lat: h.lat,
    lon: h.lon,
    km,
    etaMin: Math.round(etaMin),
    bedsFree,
    doctorOnDuty: doctorLabel,
    cathLab: h.facilities.cath_lab,
    eligible: why.length === 0,
    reasons: why,
    lastUpdated: h.lastUpdated
  };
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

  // --- API ROUTE: COGNITO & DYNAMODB AUTH CONFIG ---
  if (method === "GET" && pathname === "/api/auth-config") {
    loadEnv();
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      region: process.env.AWS_REGION || "ap-southeast-2",
      userPoolId: process.env.COGNITO_USER_POOL_ID || "",
      clientId: process.env.COGNITO_APP_CLIENT_ID || process.env.COGNITO_CLIENT_ID || "",
      identityPoolId: process.env.COGNITO_IDENTITY_POOL_ID || "",
      dynamoDbTable: process.env.DYNAMODB_TABLE_NAME || process.env.DYNAMODB_TABLE || "MediRouteMedicalProfiles"
    }));
  }

  // --- API ROUTE 0: AWS API HEALTH CHECK ---
  if (method === "GET" && pathname === "/api/aws/status") {
    try {
      const data = await awsApi.getHospitals(18.5204, 73.8567, "heart");
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        status: "CONNECTED",
        gatewayUrl: awsApi.getApiUrl(),
        hospitalsCount: DB.hospitals.length,
        blueprintVersion: "1.0 - Pune Region"
      }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        status: "LOCAL_DATABASE_ACTIVE",
        hospitalsCount: DB.hospitals.length,
        blueprintVersion: "1.0 - Pune Region"
      }));
    }
  }

  // --- API ROUTE 1: GET /hospitals ---
  if (method === "GET" && (pathname === "/hospitals" || pathname === "/api/hospitals")) {
    const lat = parseFloat(parsedUrl.query.lat) || 18.5204;
    const lon = parseFloat(parsedUrl.query.lon) || 73.8567;
    const condKey = (parsedUrl.query.condition || "heart").toLowerCase();

    const processed = DB.hospitals.map(h => evaluateHospital(h, condKey, lat, lon));

    // Sort: Eligible first by distance ascending, then ineligible by distance ascending
    const eligible = processed.filter(h => h.eligible).sort((a, b) => a.km - b.km);
    const ineligible = processed.filter(h => !h.eligible).sort((a, b) => a.km - b.km);

    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      condition: condKey,
      incidentLocation: { lat, lon },
      hospitals: [...eligible, ...ineligible]
    }));
  }

  // --- API ROUTE 2: POST /emergency ---
  if (method === "POST" && (pathname === "/emergency" || pathname === "/api/emergency")) {
    const body = await parseBody(req);
    const { condition = "heart", userLoc = { lat: 18.5204, lon: 73.8567 }, hospitalId } = body;
    const lat = parseFloat(body.lat || userLoc?.lat) || 18.5204;
    const lon = parseFloat(body.lon || userLoc?.lon) || 73.8567;

    const hospital = DB.hospitals.find(h => h.hospitalId === hospitalId) || DB.hospitals[0];

    // Find nearest AVAILABLE ambulance (prefer ALS for critical emergency conditions)
    const alsConditions = new Set([
      "heart", "cardiac", "stroke", "neuro", "trauma", "accident",
      "breathing", "bleeding", "pregnancy", "surgery", "head_injury",
      "burns", "poisoning", "bite", "seizure", "allergy", "choking",
      "diabetic", "kidney", "pediatric"
    ]);
    const requiredType = alsConditions.has(String(condition).toLowerCase()) ? "ALS" : null;

    let availableAmbs = DB.ambulances
      .filter(a => a.status === "AVAILABLE")
      .map(a => ({ ...a, km: haversine(lat, lon, a.lat, a.lon) }))
      .sort((a, b) => a.km - b.km);

    let assigned = null;
    if (requiredType) {
      assigned = availableAmbs.find(a => a.type === "ALS") || availableAmbs[0];
    } else {
      assigned = availableAmbs[0];
    }

    if (assigned) {
      const targetInDb = DB.ambulances.find(a => a.ambulanceId === assigned.ambulanceId);
      if (targetInDb) targetInDb.status = "BUSY";
    }

    const requestId = "REQ-" + Math.floor(1000 + Math.random() * 9000);
    const now = new Date().toISOString();
    const etaHospitalMin = Math.max(2, Math.round((haversine(lat, lon, hospital.lat, hospital.lon) / 30) * 60));
    const etaAmbulanceMin = assigned ? Math.max(2, Math.round((assigned.km / 30) * 60)) : null;

    const requestItem = {
      requestId,
      condition,
      userLoc: { lat, lon },
      hospitalId: hospital.hospitalId,
      hospitalName: hospital.name,
      ambulanceId: assigned ? assigned.ambulanceId : null,
      ambulance: assigned ? {
        ambulanceId: assigned.ambulanceId,
        regNo: assigned.regNo,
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

    console.log(`\n🚨 [MEDIROUTE EMERGENCY ALERT] Request: ${requestId}`);
    console.log(`Patient Condition: ${condition.toUpperCase()} | Hospital: ${hospital.name}`);
    if (assigned) {
      console.log(`Ambulance Assigned: ${assigned.operator} (${assigned.type}), ETA: ${etaAmbulanceMin} min\n`);
    }

    res.writeHead(201, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(requestItem));
  }

  // --- API ROUTE 3: GET /hospital/{id}/incoming ---
  const incomingMatch = pathname.match(/^\/(?:api\/)?hospital\/([^/]+)\/incoming$/);
  if (method === "GET" && incomingMatch) {
    const hid = incomingMatch[1];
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
    const hospital = DB.hospitals.find(h => h.hospitalId === hid);
    if (!hospital) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Hospital not found" }));
    }
    if (body.beds) hospital.beds = { ...hospital.beds, ...body.beds };
    hospital.lastUpdated = new Date().toISOString();
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(hospital));
  }

  // --- API ROUTE 7: PUT /ambulance/{id}/status ---
  const ambStatusMatch = pathname.match(/^\/(?:api\/)?ambulance\/([^/]+)\/status$/);
  if (method === "PUT" && ambStatusMatch) {
    const ambId = ambStatusMatch[1];
    const body = await parseBody(req);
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
  try {
    reqPath = decodeURIComponent(pathname);
  } catch (_) {}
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
    const isCodeAsset = ext === ".html" || ext === ".css" || ext === ".js";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": isCodeAsset ? "no-cache, no-store, must-revalidate" : "public, max-age=3600"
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

server.listen(PORT, "0.0.0.0", () => {
  console.log("===============================================================");
  console.log("🚑  MEDIROUTE SERVER IS RUNNING LIVE (Blueprint Pune Dataset)");
  console.log(`🌐  Local URL:        http://localhost:${PORT}`);
  console.log(`🏥  Hospitals:        ${DB.hospitals.length} Blueprint Hospitals Loaded`);
  console.log(`🚑  Ambulances:       ${DB.ambulances.length} Blueprint Ambulances Loaded`);
  console.log("===============================================================");
  console.log("");
  console.log("👉 1. PATIENT EMERGENCY PORTAL:    http://localhost:3000/index.html");
  console.log("👉 2. HOSPITAL STAFF DASHBOARD:    http://localhost:3000/hospital.html");
  console.log("👉 3. AMBULANCE FLEET DESK:        http://localhost:3000/ambulance.html");
  console.log("👉 4. DATA STATUS:                 http://localhost:3000/api/aws/status");
  console.log("");
  console.log("===============================================================");
});
