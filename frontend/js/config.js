/*
 * MediRoute Backend & AWS Cloud Configuration
 *
 * Automatically connects directly to live AWS API Gateway (ap-southeast-2)
 * so the web app is fully functional 24/7 on the internet without any local server.
 */
const AWS_GATEWAY_URL = "https://vtt7dsqsw8.execute-api.ap-southeast-2.amazonaws.com";

// When deployed on GitHub Pages or any live domain, call AWS API Gateway directly.
// When testing locally on localhost, optionally route through localhost or AWS directly.
const API_URL = (typeof window !== "undefined" && window.location && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"))
  ? window.location.origin
  : "https://vtt7dsqsw8.execute-api.ap-southeast-2.amazonaws.com";

const USE_MOCK = false;
const DEMO_KEY = "demo-key";
