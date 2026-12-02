/*
 * MediRoute Mock Data & Local Simulation Engine (Blueprint Pune Region)
 * Mirrors the exact API contract in js/api.js matching the Hackathon Blueprint PDF.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "mediroute_blueprint_pune_v2";
  const PUNE_CENTER = { lat: 18.5204, lon: 73.8567 }; // Pune Station (Section 7.4)

  function minutesAgoIso(mins) {
    return new Date(Date.now() - mins * 60000).toISOString();
  }

  function createSeedState() {
    return {
      nextReqSeq: 1006,
      hospitals: [
        {
          hospitalId: "H01",
          name: "Sanjeevani Multispeciality Hospital",
          category: "Multispeciality",
          address: "12 Jangli Maharaj Road, Shivajinagar, Pune 411005",
          phone: "+91 20 5550 0101",
          lat: 18.5308,
          lon: 73.8475,
          facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: true,
            general_physician: true,
            emergency: true,
            surgeon: false, // in surgery
            neurologist: true
          },
          beds: { icu: 4, cardiac_icu: 2, trauma: 3, general: 35 },
          lastUpdated: minutesAgoIso(2)
        },
        {
          hospitalId: "H02",
          name: "Heartline Cardiac Centre",
          category: "Cardiac Centre",
          address: "4 Prabhat Lane, Deccan, Pune 411004",
          phone: "+91 20 5550 0102",
          lat: 18.5158,
          lon: 73.8412,
          facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: true,
            general_physician: false,
            emergency: true,
            surgeon: false,
            neurologist: false
          },
          beds: { icu: 2, cardiac_icu: 5, trauma: 0, general: 14 },
          lastUpdated: minutesAgoIso(3)
        },
        {
          hospitalId: "H03",
          name: "Lifebridge Trauma Centre",
          category: "Trauma Centre",
          address: "88 Airport Avenue, Yerwada, Pune 411006",
          phone: "+91 20 5550 0103",
          lat: 18.5530,
          lon: 73.8870,
          facilities: { cath_lab: "NONE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: false,
            general_physician: false,
            emergency: true,
            surgeon: true,
            neurologist: false
          },
          beds: { icu: 3, cardiac_icu: 0, trauma: 6, general: 10 },
          lastUpdated: minutesAgoIso(1)
        },
        {
          hospitalId: "H05",
          name: "Apex Neuro & Multispeciality Hospital",
          category: "Multispeciality",
          address: "23 Parihar Park Rd, Aundh, Pune 411007",
          phone: "+91 20 5550 0105",
          lat: 18.5590,
          lon: 73.8077,
          facilities: { cath_lab: "NONE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: false,
            general_physician: false,
            emergency: true,
            surgeon: false,
            neurologist: true
          },
          beds: { icu: 5, cardiac_icu: 0, trauma: 2, general: 18 },
          lastUpdated: minutesAgoIso(2)
        },
        {
          hospitalId: "H06",
          name: "Riverside Cardiac Institute",
          category: "Cardiac Centre",
          address: "5 MG Marg, Camp, Pune 411001",
          phone: "+91 20 5550 0106",
          lat: 18.5136,
          lon: 73.8800,
          facilities: { cath_lab: "OCCUPIED", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: true,
            general_physician: false,
            emergency: true,
            surgeon: false,
            neurologist: false
          },
          beds: { icu: 1, cardiac_icu: 0, trauma: 0, general: 9 }, // 0 free Cardiac ICU beds
          lastUpdated: minutesAgoIso(4)
        },
        {
          hospitalId: "H07",
          name: "Metro Trauma & Ortho Centre",
          category: "Trauma Centre",
          address: "61 Magarpatta Chowk, Hadapsar, Pune 411028",
          phone: "+91 20 5550 0107",
          lat: 18.5089,
          lon: 73.9260,
          facilities: { cath_lab: "NONE", ct_scan: true, mri: false, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: false,
            general_physician: false,
            emergency: true,
            surgeon: true,
            neurologist: false
          },
          beds: { icu: 2, cardiac_icu: 0, trauma: 7, general: 12 },
          lastUpdated: minutesAgoIso(1)
        },
        {
          hospitalId: "H09",
          name: "Careway Multispeciality Hospital",
          category: "Multispeciality",
          address: "30 Balewadi Circle, Baner, Pune 411045",
          phone: "+91 20 5550 0109",
          lat: 18.5590,
          lon: 73.7868,
          facilities: { cath_lab: "AVAILABLE", ct_scan: true, mri: true, blood_bank: true, emergency_ot: true },
          doctors: {
            cardiologist: true,
            general_physician: true,
            emergency: true,
            surgeon: true,
            neurologist: false // BUSY in surgery (PDF Page 5)
          },
          beds: { icu: 6, cardiac_icu: 3, trauma: 4, general: 48 },
          lastUpdated: minutesAgoIso(3)
        }
      ],
      ambulances: [
        {
          ambulanceId: "A01",
          unitCode: "MR-UNIT-0001",
          operator: "H01 Sanjeevani ALS Unit",
          phone: "+91 20 5550 0101",
          status: "AVAILABLE",
          type: "ALS",
          lat: 18.5230,
          lon: 73.8520
        },
        {
          ambulanceId: "A02",
          unitCode: "MR-UNIT-0002",
          operator: "H02 Heartline BLS Van",
          phone: "+91 20 5550 0102",
          status: "AVAILABLE",
          type: "BLS",
          lat: 18.5167,
          lon: 73.8420
        },
        {
          ambulanceId: "A03",
          unitCode: "MR-UNIT-0003",
          operator: "H03 Lifebridge ALS Unit",
          phone: "+91 20 5550 0103",
          status: "AVAILABLE",
          type: "ALS",
          lat: 18.5510,
          lon: 73.8800
        },
        {
          ambulanceId: "A04",
          unitCode: "MR-UNIT-0004",
          operator: "H04 Greenfield Basic Van",
          phone: "+91 20 5550 0104",
          status: "AVAILABLE",
          type: "BLS",
          lat: 18.5100,
          lon: 73.8100
        },
        {
          ambulanceId: "A06",
          unitCode: "MR-UNIT-0006",
          operator: "H06 Riverside Emergency BLS",
          phone: "+91 20 5550 0106",
          status: "AVAILABLE",
          type: "BLS",
          lat: 18.5150,
          lon: 73.8750
        },
        {
          ambulanceId: "A09",
          unitCode: "MR-UNIT-0009",
          operator: "H09 Careway Critical Response",
          phone: "+91 20 5550 0109",
          status: "AVAILABLE",
          type: "ALS",
          lat: 18.5570,
          lon: 73.7900
        },
        {
          ambulanceId: "A11",
          unitCode: "MR-UNIT-0011",
          operator: "SafeWay Ambulance Services (Private ALS)",
          phone: "+91 98220 90011",
          status: "AVAILABLE",
          type: "ALS",
          lat: 18.5290,
          lon: 73.8740
        },
        {
          ambulanceId: "A12",
          unitCode: "MR-UNIT-0012",
          operator: "CityCare Transport (Private Basic)",
          phone: "+91 98220 90012",
          status: "AVAILABLE",
          type: "BLS",
          lat: 18.5030,
          lon: 73.8560
        },
        {
          ambulanceId: "A17",
          unitCode: "MR-UNIT-0017",
          operator: "H06 Riverside ALS Fleet",
          phone: "+91 20 5550 0106",
          status: "AVAILABLE",
          type: "ALS",
          lat: 18.5185,
          lon: 73.8905
        }
      ],
      requests: []
    };
  }

  let memoryState = null;

  function loadState() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.hospitals) && parsed.hospitals.length >= 7) {
          return parsed;
        }
      }
    } catch (_) {}
    if (!memoryState) {
      memoryState = createSeedState();
    }
    return memoryState;
  }

  function saveState(state) {
    memoryState = state;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (_) {}
  }

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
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

  function evaluateHospital(h, condKey) {
    const reasons = [];
    let bedsFree = 0;
    let doctorLabel = "";
    const cond = (condKey || "heart").toLowerCase();
    const isMultispeciality = h.category === "Multispeciality";

    if (cond === "heart" || cond === "cardiac") {
      const cIcu = Number(h.beds.cardiac_icu) || 0;
      const gIcu = Number(h.beds.icu) || 0;
      bedsFree = cIcu > 0 ? cIcu : gIcu;

      if (!h.doctors.cardiologist) {
        reasons.push("No cardiologist available for emergency");
        doctorLabel = "No cardiologist";
      } else {
        doctorLabel = "Cardiologist on duty";
      }

      if (cIcu <= 0 && gIcu <= 0) {
        reasons.push("No cardiac ICU bed available (0 free)");
      }

      if (h.facilities && h.facilities.cath_lab === "OCCUPIED") {
        reasons.push("Cath lab OCCUPIED");
      }

    } else if (cond === "stroke" || cond === "neuro" || cond === "seizure") {
      bedsFree = Number(h.beds.icu) || 0;
      if (bedsFree <= 0) {
        reasons.push("No ICU bed available");
      }

      if (!h.doctors.neurologist) {
        reasons.push(h.hospitalId === "H09" ? "Neurologist not available (BUSY)" : "No neurologist available for emergency");
        doctorLabel = h.hospitalId === "H09" ? "Neurologist busy in surgery" : "No neurologist";
      } else {
        doctorLabel = "Neurologist on duty";
      }

      if (!h.facilities || !h.facilities.ct_scan) {
        reasons.push("No CT scan facility");
      }

    } else if (cond === "trauma" || cond === "accident") {
      bedsFree = Number(h.beds.trauma) || 0;
      if (bedsFree <= 0) {
        reasons.push("No trauma bed available");
      }

      if (!h.doctors.surgeon && !h.doctors.emergency) {
        reasons.push("No trauma surgeon on duty");
        doctorLabel = "No trauma specialist";
      } else {
        doctorLabel = h.doctors.surgeon ? "Trauma surgeon on duty" : "Emergency specialist on duty";
      }

      if (!h.facilities || !h.facilities.blood_bank) {
        reasons.push("No blood bank");
      }

    } else if (cond === "bleeding") {
      bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
      if (bedsFree <= 0) reasons.push("No trauma or ICU bed available");
      if (!h.facilities || !h.facilities.blood_bank) reasons.push("No blood bank");
      if (!h.facilities || !h.facilities.emergency_ot) reasons.push("No emergency OT");
      if (!h.doctors.surgeon && !h.doctors.emergency) {
        reasons.push("No surgical or emergency specialist on duty");
        doctorLabel = "No emergency specialist";
      } else {
        doctorLabel = h.doctors.surgeon ? "Surgeon on duty" : "Emergency specialist on duty";
      }

    } else if (cond === "surgery") {
      bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
      if (bedsFree <= 0) reasons.push("No surgical / ICU bed available");
      if (!h.doctors.surgeon) {
        reasons.push(h.hospitalId === "H01" ? "Surgeon unavailable (in surgery)" : "No surgeon available on duty");
        doctorLabel = h.hospitalId === "H01" ? "Surgeon in surgery" : "No surgeon on duty";
      } else {
        doctorLabel = "Surgeon on duty";
      }
      if (!h.facilities || !h.facilities.emergency_ot) reasons.push("No emergency OT available");
      if (!h.facilities || !h.facilities.blood_bank) reasons.push("No blood bank facility");

    } else if (cond === "pregnancy") {
      bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
      if (!isMultispeciality) reasons.push("Specialty centre only — requires multispeciality maternity care");
      if (!h.facilities || !h.facilities.emergency_ot) reasons.push("No emergency OT available");
      if (!h.facilities || !h.facilities.blood_bank) reasons.push("No blood bank facility");
      if (bedsFree <= 0) reasons.push("No general or ICU bed available");
      doctorLabel = (h.doctors.general_physician || h.doctors.emergency) ? "Emergency / OB-ER duty" : "Emergency specialist";

    } else if (cond === "fracture") {
      bedsFree = Number(h.beds.trauma) || 0;
      if (bedsFree <= 0) reasons.push("No trauma / orthopedic bed available");
      if (!h.doctors.surgeon && !h.doctors.emergency) {
        reasons.push("No orthopedic or trauma specialist on duty");
        doctorLabel = "No trauma specialist";
      } else {
        doctorLabel = "Trauma / Orthopedic care on duty";
      }

    } else if (cond === "head_injury") {
      bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.trauma) || 0);
      if (!h.facilities || !h.facilities.ct_scan) reasons.push("No CT scan facility");
      if (bedsFree <= 0) reasons.push("No ICU or trauma bed available");
      if (!h.doctors.neurologist && !h.doctors.surgeon && !h.doctors.emergency) {
        reasons.push("No neuro or trauma specialist on duty");
        doctorLabel = "No neuro/trauma specialist";
      } else {
        doctorLabel = h.doctors.neurologist ? "Neurologist on duty" : "Emergency / Trauma specialist";
      }

    } else if (cond === "burns") {
      bedsFree = (Number(h.beds.trauma) || 0) + (Number(h.beds.icu) || 0);
      if (bedsFree <= 0) reasons.push("No trauma or ICU bed available");
      if (!h.facilities || !h.facilities.blood_bank) reasons.push("No blood bank facility");
      doctorLabel = h.doctors.surgeon ? "Emergency / Surgical care" : "Emergency specialist on duty";

    } else if (cond === "breathing" || cond === "allergy" || cond === "choking" || cond === "poisoning") {
      bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.general) || 0);
      if ((Number(h.beds.icu) || 0) <= 0) reasons.push("No ICU monitoring bed available");
      if (!h.doctors.emergency && !h.doctors.general_physician) {
        reasons.push("No emergency specialist on duty");
        doctorLabel = "No emergency specialist";
      } else {
        doctorLabel = "Emergency / Critical care on duty";
      }

    } else if (cond === "bite") {
      bedsFree = (Number(h.beds.icu) || 0) + (Number(h.beds.general) || 0);
      if (!h.facilities || !h.facilities.blood_bank) reasons.push("No blood bank / antivenom support");
      if (bedsFree <= 0) reasons.push("No ICU or emergency bed available");
      doctorLabel = "Emergency / Toxicology duty";

    } else if (cond === "kidney") {
      bedsFree = Number(h.beds.icu) || 0;
      if (!isMultispeciality) reasons.push("Requires multispeciality renal / ICU support");
      if (bedsFree <= 0) reasons.push("No ICU bed available");
      doctorLabel = "Critical care / Physician on duty";

    } else if (cond === "diabetic" || cond === "pediatric" || cond === "mental_health" || cond === "eye_injury" || cond === "ent") {
      bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
      if (!isMultispeciality) reasons.push("Specialty centre only — requires multispeciality hospital");
      if (bedsFree <= 0) reasons.push("No emergency or general bed available");
      doctorLabel = (h.doctors.general_physician || h.doctors.emergency) ? "Emergency / Multispeciality duty" : "Physician on duty";

    } else {
      bedsFree = (Number(h.beds.general) || 0) + (Number(h.beds.icu) || 0);
      if (bedsFree <= 0) {
        reasons.push("No emergency bed free");
      }
      doctorLabel = (h.doctors.general_physician || h.doctors.emergency)
        ? "Physician on duty"
        : "Duty specialist available";
    }

    return {
      eligible: reasons.length === 0,
      reasons,
      bedsFree,
      doctorOnDuty: doctorLabel
    };
  }

  function parseQuery(path) {
    const qIdx = path.indexOf("?");
    const pathname = qIdx === -1 ? path : path.slice(0, qIdx);
    const params = new URLSearchParams(qIdx === -1 ? "" : path.slice(qIdx + 1));
    return { pathname, params };
  }

  function handle(method, path, body) {
    const state = loadState();
    const { pathname, params } = parseQuery(path);
    const upperMethod = String(method || "GET").toUpperCase();

    // GET /hospitals?lat=&lon=&condition=...
    if (upperMethod === "GET" && pathname === "/hospitals") {
      const lat = Number(params.get("lat")) || PUNE_CENTER.lat;
      const lon = Number(params.get("lon")) || PUNE_CENTER.lon;
      const condition = params.get("condition") || "heart";

      const hospitals = state.hospitals.map((h) => {
        const km = haversineKm(lat, lon, h.lat, h.lon);
        const etaMin = Math.max(2, Math.round((km / 30) * 60));
        const evalResult = evaluateHospital(h, condition);
        return {
          hospitalId: h.hospitalId,
          name: h.name,
          category: h.category,
          address: h.address,
          km,
          etaMin,
          eligible: evalResult.eligible,
          reasons: evalResult.reasons,
          bedsFree: evalResult.bedsFree,
          doctorOnDuty: evalResult.doctorOnDuty,
          lastUpdated: h.lastUpdated,
          phone: h.phone
        };
      });

      hospitals.sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        return a.km - b.km;
      });

      return { hospitals };
    }

    // POST /emergency
    if (upperMethod === "POST" && pathname === "/emergency") {
      const payload = body || {};
      const lat = Number(payload.lat) || PUNE_CENTER.lat;
      const lon = Number(payload.lon) || PUNE_CENTER.lon;
      const condition = payload.condition || "heart";
      const hospital = state.hospitals.find((h) => h.hospitalId === payload.hospitalId) || state.hospitals[0];

      const alsConditions = new Set([
        "heart", "cardiac", "stroke", "neuro", "trauma", "accident",
        "breathing", "bleeding", "pregnancy", "surgery", "head_injury",
        "burns", "poisoning", "bite", "seizure", "allergy", "choking",
        "diabetic", "kidney", "pediatric"
      ]);
      const requiredType = alsConditions.has(String(condition).toLowerCase()) ? "ALS" : null;

      const availableAmbs = state.ambulances
        .filter((a) => a.status === "AVAILABLE")
        .map((a) => ({
          amb: a,
          km: haversineKm(lat, lon, a.lat, a.lon)
        }))
        .sort((a, b) => a.km - b.km);

      let assigned = null;
      if (availableAmbs.length > 0) {
        if (requiredType) {
          const match = availableAmbs.find(item => item.amb.type === "ALS");
          assigned = match ? match.amb : availableAmbs[0].amb;
        } else {
          assigned = availableAmbs[0].amb;
        }
        assigned.status = "BUSY";
      }

      const reqId = "REQ-" + (state.nextReqSeq++);
      const etaAmbulanceMin = assigned ? Math.max(2, Math.round((haversineKm(lat, lon, assigned.lat, assigned.lon) / 30) * 60)) : null;

      const newReq = {
        requestId: reqId,
        hospitalId: hospital.hospitalId,
        hospitalName: hospital.name,
        condition,
        status: "ALERTED",
        etaMin: Math.max(2, Math.round((haversineKm(lat, lon, hospital.lat, hospital.lon) / 30) * 60)),
        ambulance: assigned ? {
          ambulanceId: assigned.ambulanceId,
          operator: assigned.operator,
          phone: assigned.phone,
          type: assigned.type,
          etaMin: etaAmbulanceMin
        } : null,
        createdAt: new Date().toISOString()
      };

      state.requests.unshift(newReq);
      saveState(state);
      return newReq;
    }

    // GET /emergency/{id}
    const emgMatch = pathname.match(/^\/emergency\/([^/]+)$/);
    if (upperMethod === "GET" && emgMatch) {
      const reqId = emgMatch[1];
      const found = state.requests.find((r) => r.requestId === reqId);
      if (!found) throw new Error("Emergency request not found.");
      return found;
    }

    // GET /hospital/{id}/incoming
    const incMatch = pathname.match(/^\/hospital\/([^/]+)\/incoming$/);
    if (upperMethod === "GET" && incMatch) {
      const hid = incMatch[1];
      const incoming = state.requests
        .filter((r) => r.hospitalId === hid && (r.status === "ALERTED" || r.status === "READY"))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return { requests: incoming };
    }

    // PUT /emergency/{id}/ack
    const ackMatch = pathname.match(/^\/emergency\/([^/]+)\/ack$/);
    if ((upperMethod === "PUT" || upperMethod === "POST") && ackMatch) {
      const reqId = ackMatch[1];
      const target = state.requests.find((r) => r.requestId === reqId);
      if (!target) throw new Error("Emergency request not found.");
      target.status = "READY";
      target.ackAt = new Date().toISOString();
      saveState(state);
      return target;
    }

    // PUT /hospital/{id}/status
    const hospStatusMatch = pathname.match(/^\/hospital\/([^/]+)\/status$/);
    if (upperMethod === "PUT" && hospStatusMatch) {
      const hid = hospStatusMatch[1];
      const target = state.hospitals.find((h) => h.hospitalId === hid);
      if (!target) throw new Error("Hospital not found.");
      if (body && body.beds) target.beds = { ...target.beds, ...body.beds };
      target.lastUpdated = new Date().toISOString();
      saveState(state);
      return target;
    }

    // PUT /ambulance/{id}/status
    const ambStatusMatch = pathname.match(/^\/ambulance\/([^/]+)\/status$/);
    if (upperMethod === "PUT" && ambStatusMatch) {
      const ambId = ambStatusMatch[1];
      const target = state.ambulances.find((a) => a.ambulanceId === ambId);
      if (!target) throw new Error("Ambulance not found.");
      if (body && body.status) target.status = body.status;
      saveState(state);
      return target;
    }

    // GET /all-ambulances
    if (upperMethod === "GET" && pathname === "/all-ambulances") {
      return state.ambulances;
    }

    throw new Error("Unhandled endpoint in mock engine: " + pathname);
  }

  global.MediRouteMock = {
    handle,
    getSnapshot: () => loadState()
  };
})(typeof window !== "undefined" ? window : global);
