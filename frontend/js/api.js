/*
 * MediRoute API Client
 * Single network gateway reading API_URL, USE_MOCK, and DEMO_KEY from js/config.js.
 */
(function (global) {
  "use strict";

  const MOCK_DELAY_MS = 400;

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function request(method, path, body) {
    const upperMethod = String(method || "GET").toUpperCase();

    if (typeof USE_MOCK !== "undefined" && USE_MOCK) {
      await delay(MOCK_DELAY_MS);
      if (!global.MediRouteMock) {
        throw new Error("Mock data module is unavailable.");
      }
      return global.MediRouteMock.handle(upperMethod, path, body);
    }

    let base = typeof API_URL === "string" ? API_URL.trim().replace(/\/+$/, "") : "";
    if (!base && typeof window !== "undefined" && window.location && window.location.origin && window.location.origin !== "null" && !window.location.origin.startsWith("file:")) {
      base = window.location.origin;
    }
    if (!base) {
      base = "http://localhost:3000";
    }

    const headers = {};
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (upperMethod === "POST" || upperMethod === "PUT") {
      headers["x-demo-key"] = typeof DEMO_KEY === "string" ? DEMO_KEY : "";
    }

    let response;
    try {
      response = await fetch(base + path, {
        method: upperMethod,
        headers: headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      if (!response.ok && global.MediRouteMock) {
        return global.MediRouteMock.handle(upperMethod, path, body);
      }
    } catch (_) {
      if (global.MediRouteMock) {
        return global.MediRouteMock.handle(upperMethod, path, body);
      }
      throw new Error("Unable to reach the MediRoute service. Please check your connection or call 108 / 112.");
    }

    let data = null;
    try {
      const text = await response.text();
      data = text ? JSON.parse(text) : {};
    } catch (_) {
      data = null;
    }

    if (!response.ok) {
      const msg = (data && (data.message || data.error)) ||
        "Service returned an unexpected error (" + response.status + ").";
      throw new Error(msg);
    }

    return data;
  }

  global.MediRouteApi = {
    getHospitals: function (lat, lon, condition) {
      const params = new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
        condition: String(condition || "other")
      });
      return request("GET", "/hospitals?" + params.toString());
    },

    createEmergency: function (payload) {
      return request("POST", "/emergency", payload);
    },

    getEmergency: function (requestId) {
      return request("GET", "/emergency/" + encodeURIComponent(requestId));
    },

    getHospitalIncoming: function (hospitalId) {
      return request("GET", "/hospital/" + encodeURIComponent(hospitalId) + "/incoming");
    },

    ackEmergency: function (requestId) {
      return request("PUT", "/emergency/" + encodeURIComponent(requestId) + "/ack");
    },

    updateHospitalStatus: function (hospitalId, payload) {
      return request("PUT", "/hospital/" + encodeURIComponent(hospitalId) + "/status", payload);
    },

    updateAmbulanceStatus: function (ambulanceId, payload) {
      return request("PUT", "/ambulance/" + encodeURIComponent(ambulanceId) + "/status", payload);
    }
  };
})(window);
