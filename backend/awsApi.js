/**
 * MediRoute AWS API Gateway Client (Node.js)
 * Allows accessing the live AWS API directly from the backend.
 */

const https = require("https");
const http = require("http");
const { URL } = require("url");

const DEFAULT_AWS_API_URL = process.env.AWS_API_URL || "https://vtt7dsqsw8.execute-api.ap-southeast-2.amazonaws.com";
const DEFAULT_DEMO_KEY = process.env.DEMO_KEY || "demo-key";

/**
 * Perform an HTTP/HTTPS request to the AWS API Gateway
 */
function request(method, path, body = null, customBaseUrl = null) {
  return new Promise((resolve, reject) => {
    const baseUrl = (customBaseUrl || DEFAULT_AWS_API_URL).replace(/\/+$/, "");
    const targetUrl = new URL(baseUrl + path);
    const isHttps = targetUrl.protocol === "https:";
    const client = isHttps ? https : http;

    const payload = body ? JSON.stringify(body) : null;

    const options = {
      method: method.toUpperCase(),
      hostname: targetUrl.hostname,
      port: targetUrl.port || (isHttps ? 443 : 80),
      path: targetUrl.pathname + targetUrl.search,
      headers: {
        "Accept": "application/json",
        "x-demo-key": DEFAULT_DEMO_KEY
      }
    };

    if (payload) {
      options.headers["Content-Type"] = "application/json";
      options.headers["Content-Length"] = Buffer.byteLength(payload);
    }

    const req = client.request(options, (res) => {
      let data = "";
      res.setEncoding("utf8");

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        let parsed = null;
        try {
          parsed = data ? JSON.parse(data) : {};
        } catch (_) {
          parsed = { raw: data };
        }

        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(parsed);
        } else {
          const err = new Error(
            (parsed && (parsed.message || parsed.error)) ||
            `AWS API returned status ${res.statusCode}`
          );
          err.statusCode = res.statusCode;
          err.response = parsed;
          reject(err);
        }
      });
    });

    req.on("error", (err) => {
      reject(new Error(`Failed to connect to AWS API: ${err.message}`));
    });

    req.setTimeout(8000, () => {
      req.destroy();
      reject(new Error("AWS API request timed out after 8s"));
    });

    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

module.exports = {
  getApiUrl: () => DEFAULT_AWS_API_URL,

  getHospitals: function (lat = -33.8688, lon = 151.2093, condition = "heart") {
    const query = `?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&condition=${encodeURIComponent(condition)}`;
    return request("GET", `/hospitals${query}`);
  },

  createEmergency: function (payload) {
    return request("POST", "/emergency", payload);
  },

  getEmergency: function (requestId) {
    return request("GET", `/emergency/${encodeURIComponent(requestId)}`);
  },

  getHospitalIncoming: function (hospitalId) {
    return request("GET", `/hospital/${encodeURIComponent(hospitalId)}/incoming`);
  },

  ackEmergency: function (requestId) {
    return request("PUT", `/emergency/${encodeURIComponent(requestId)}/ack`);
  },

  updateHospitalStatus: function (hospitalId, payload) {
    return request("PUT", `/hospital/${encodeURIComponent(hospitalId)}/status`, payload);
  },

  updateAmbulanceStatus: function (ambulanceId, payload) {
    return request("PUT", `/ambulance/${encodeURIComponent(ambulanceId)}/status`, payload);
  },

  rawRequest: request
};
