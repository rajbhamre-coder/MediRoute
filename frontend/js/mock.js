/*
 * MediRoute Mock Data & Local Simulation Engine (Pune)
 * Mirrors the exact API contract in js/api.js when USE_MOCK is true.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "mediroute_mock_state_v1";
  const PUNE_CENTER = { lat: 18.5204, lon: 73.8567 };

  function minutesAgoIso(mins) {
    return new Date(Date.now() - mins * 60000).toISOString();
  }

  function createSeedState() {
    return {
      nextReqSeq: 102,
      hospitals: [
        {
          hospitalId: "hosp-sahyadri",
          name: "Sahyadri Lifeline Hospital (Deccan)",
          lat: 18.5158,
          lon: 73.8414,
          phone: "+91-20-6721-5001",
          beds: { icu: 4, trauma: 3, general: 12 },
          doctors: { cardiologist: true, surgeon: true, physician: true },
          lastUpdated: minutesAgoIso(2)
        },
        {
          hospitalId: "hosp-deenanath",
          name: "Deenanath Care & Trauma Centre (Erandwane)",
          lat: 18.5021,
          lon: 73.8331,
          phone: "+91-20-6721-5002",
          beds: { icu: 2, trauma: 5, general: 8 },
          doctors: { cardiologist: false, surgeon: true, physician: true },
          lastUpdated: minutesAgoIso(4)
        },
        {
          hospitalId: "hosp-ruby",
          name: "Ruby Hall Metro Clinic (Sassoon Road)",
          lat: 18.5335,
          lon: 73.8768,
          phone: "+91-20-6721-5003",
          beds: { icu: 3, trauma: 0, general: 5 },
          doctors: { cardiologist: true, surgeon: false, physician: true },
          lastUpdated: minutesAgoIso(14)
        },
        {
          hospitalId: "hosp-jehangir",
          name: "Jehangir City Emergency Unit (Bund Garden)",
          lat: 18.5308,
          lon: 73.8780,
          phone: "+91-20-6721-5004",
          beds: { icu: 0, trauma: 0, general: 0 },
          doctors: { cardiologist: false, surgeon: false, physician: false },
          lastUpdated: minutesAgoIso(18)
        }
      ],
      ambulances: [
        {
          ambulanceId: "amb-1081",
          unitCode: "MH-12-EM-1081",
          operator: "Rohan Kulkarni",
          phone: "+91-98220-11081",
          status: "AVAILABLE",
          lat: 18.5180,
          lon: 73.8490
        },
        {
          ambulanceId: "amb-1082",
          unitCode: "MH-12-EM-1082",
          operator: "Priya Deshmukh",
          phone: "+91-98220-11082",
          status: "AVAILABLE",
          lat: 18.5085,
          lon: 73.8380
        },
        {
          ambulanceId: "amb-1083",
          unitCode: "MH-12-EM-1083",
          operator: "Vikram Joshi",
          phone: "+91-98220-11083",
          status: "BUSY",
          lat: 18.5290,
          lon: 73.8710
        }
      ],
      requests: [
        {
          requestId: "REQ-101",
          hospitalId: "hosp-sahyadri",
          hospitalName: "Sahyadri Lifeline Hospital (Deccan)",
          condition: "heart",
          etaMin: 8,
          status: "ALERTED",
          ambulance: {
            ambulanceId: "amb-1083",
            operator: "Vikram Joshi",
            phone: "+91-98220-11083",
            etaMin: 6
          }
        }
      ]
    };
  }

  let memoryState = null;

  function loadState() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.hospitals) && Array.isArray(parsed.ambulances)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to in-memory state when storage is restricted
    }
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
    } catch (_) {
      // Ignore storage quota / privacy mode errors
    }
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
    return Math.max(0.6, Number((R * c).toFixed(1)));
  }

  function evaluateHospital(h, condition) {
    const reasons = [];
    let bedsFree = 0;
    let doctorLabel = "";

    if (condition === "heart") {
      bedsFree = h.beds.icu;
      if (h.beds.icu <= 0) reasons.push("No ICU bed free");
      if (!h.doctors.cardiologist) reasons.push("No cardiologist on duty");
      doctorLabel = h.doctors.cardiologist ? "Cardiologist on duty" : "No cardiologist";
    } else if (condition === "trauma") {
      bedsFree = h.beds.trauma;
      if (h.beds.trauma <= 0) reasons.push("No trauma bed free");
      if (!h.doctors.surgeon) reasons.push("No surgeon on duty");
      doctorLabel = h.doctors.surgeon ? "Trauma surgeon on duty" : "No surgeon";
    } else {
      bedsFree = h.beds.general + h.beds.icu;
      if (bedsFree <= 0) reasons.push("No emergency bed free");
      if (!h.doctors.physician && !h.doctors.surgeon && !h.doctors.cardiologist) {
        reasons.push("No physician on duty");
      }
      doctorLabel = h.doctors.physician
        ? "Emergency physician on duty"
        : h.doctors.surgeon || h.doctors.cardiologist
          ? "Duty specialist available"
          : "No doctor on duty";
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

    // GET /hospitals?lat=&lon=&condition=heart|trauma|other
    if (upperMethod === "GET" && pathname === "/hospitals") {
      const lat = Number(params.get("lat")) || PUNE_CENTER.lat;
      const lon = Number(params.get("lon")) || PUNE_CENTER.lon;
      const condition = params.get("condition") || "other";

      const hospitals = state.hospitals.map((h) => {
        const km = haversineKm(lat, lon, h.lat, h.lon);
        const etaMin = Math.max(4, Math.round(km * 3.1 + 3));
        const evalResult = evaluateHospital(h, condition);
        return {
          hospitalId: h.hospitalId,
          name: h.name,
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
        return a.etaMin - b.etaMin;
      });

      return { hospitals };
    }

    // POST /emergency
    if (upperMethod === "POST" && pathname === "/emergency") {
      const payload = body || {};
      const lat = Number(payload.lat) || PUNE_CENTER.lat;
      const lon = Number(payload.lon) || PUNE_CENTER.lon;
      const condition = payload.condition || "other";
      const hospital = state.hospitals.find((h) => h.hospitalId === payload.hospitalId);

      if (!hospital) {
        throw new Error("Selected hospital was not found.");
      }

      const availableAmbs = state.ambulances
        .filter((a) => a.status === "AVAILABLE")
        .map((a) => ({
          amb: a,
          km: haversineKm(lat, lon, a.lat, a.lon)
        }))
        .sort((a, b) => a.km - b.km);

      let assignedAmbulance = null;
      if (availableAmbs.length > 0) {
        const chosen = availableAmbs[0];
        chosen.amb.status = "BUSY";
        assignedAmbulance = {
          ambulanceId: chosen.amb.ambulanceId,
          operator: `${chosen.amb.operator} (${chosen.amb.unitCode})`,
          phone: chosen.amb.phone,
          etaMin: Math.max(3, Math.round(chosen.km * 2.8 + 2))
        };
      }

      const hospKm = haversineKm(lat, lon, hospital.lat, hospital.lon);
      const hospEta = Math.max(4, Math.round(hospKm * 3.1 + 3));
      const requestId = "REQ-" + state.nextReqSeq++;
      const reqRecord = {
        requestId,
        hospitalId: hospital.hospitalId,
        hospitalName: hospital.name,
        condition,
        etaMin: hospEta,
        status: "ALERTED",
        ambulance: assignedAmbulance
      };

      state.requests.unshift(reqRecord);
      saveState(state);

      return {
        requestId: reqRecord.requestId,
        status: reqRecord.status,
        ambulance: reqRecord.ambulance
      };
    }

    // GET /emergency/{id}
    const emergMatch = pathname.match(/^\/emergency\/([^/]+)$/);
    if (upperMethod === "GET" && emergMatch) {
      const id = decodeURIComponent(emergMatch[1]);
      const reqRecord = state.requests.find((r) => r.requestId === id);
      if (!reqRecord) {
        throw new Error("Emergency request not found.");
      }
      return {
        status: reqRecord.status,
        hospitalName: reqRecord.hospitalName,
        ambulance: reqRecord.ambulance
      };
    }

    // PUT /emergency/{id}/ack
    const ackMatch = pathname.match(/^\/emergency\/([^/]+)\/ack$/);
    if (upperMethod === "PUT" && ackMatch) {
      const id = decodeURIComponent(ackMatch[1]);
      const reqRecord = state.requests.find((r) => r.requestId === id);
      if (!reqRecord) {
        throw new Error("Emergency request not found.");
      }
      reqRecord.status = "READY";
      saveState(state);
      return {
        requestId: reqRecord.requestId,
        status: reqRecord.status
      };
    }

    // GET /hospital/{id}/incoming
    const incomingMatch = pathname.match(/^\/hospital\/([^/]+)\/incoming$/);
    if (upperMethod === "GET" && incomingMatch) {
      const hospId = decodeURIComponent(incomingMatch[1]);
      const requests = state.requests
        .filter((r) => r.hospitalId === hospId)
        .map((r) => ({
          requestId: r.requestId,
          condition: r.condition,
          etaMin: r.etaMin,
          status: r.status
        }));
      return { requests };
    }

    // PUT /hospital/{id}/status
    const hospStatusMatch = pathname.match(/^\/hospital\/([^/]+)\/status$/);
    if (upperMethod === "PUT" && hospStatusMatch) {
      const hospId = decodeURIComponent(hospStatusMatch[1]);
      const hospital = state.hospitals.find((h) => h.hospitalId === hospId);
      if (!hospital) {
        throw new Error("Hospital not found.");
      }
      const payload = body || {};
      if (payload.beds) {
        hospital.beds = {
          icu: Math.max(0, Number(payload.beds.icu) || 0),
          trauma: Math.max(0, Number(payload.beds.trauma) || 0),
          general: Math.max(0, Number(payload.beds.general) || 0)
        };
      }
      if (payload.doctors) {
        hospital.doctors = {
          cardiologist: Boolean(payload.doctors.cardiologist),
          surgeon: Boolean(payload.doctors.surgeon),
          physician: Boolean(payload.doctors.physician)
        };
      }
      hospital.lastUpdated = new Date().toISOString();
      saveState(state);
      return {
        hospitalId: hospital.hospitalId,
        beds: hospital.beds,
        doctors: hospital.doctors,
        lastUpdated: hospital.lastUpdated
      };
    }

    // PUT /ambulance/{id}/status
    const ambStatusMatch = pathname.match(/^\/ambulance\/([^/]+)\/status$/);
    if (upperMethod === "PUT" && ambStatusMatch) {
      const ambId = decodeURIComponent(ambStatusMatch[1]);
      const amb = state.ambulances.find((a) => a.ambulanceId === ambId);
      if (!amb) {
        throw new Error("Ambulance not found.");
      }
      const payload = body || {};
      amb.status = payload.status === "BUSY" ? "BUSY" : "AVAILABLE";
      if (typeof payload.lat === "number" && !Number.isNaN(payload.lat)) {
        amb.lat = payload.lat;
      }
      if (typeof payload.lon === "number" && !Number.isNaN(payload.lon)) {
        amb.lon = payload.lon;
      }
      saveState(state);
      return {
        ambulanceId: amb.ambulanceId,
        status: amb.status,
        lat: amb.lat,
        lon: amb.lon
      };
    }

    throw new Error("Unsupported mock endpoint: " + upperMethod + " " + pathname);
  }

  function getSnapshot() {
    return loadState();
  }

  global.MediRouteMock = {
    handle: handle,
    getSnapshot: getSnapshot
  };
})(window);
