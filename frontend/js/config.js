/*
 * MediRoute Backend & AWS Cloud Configuration
 *
 * Automatically connects directly to live AWS API Gateway (ap-southeast-2)
 * so the web app is fully functional 24/7 on the internet without any local server.
 */
const AWS_GATEWAY_URL = "https://vtt7dsqsw8.execute-api.ap-southeast-2.amazonaws.com";

// When served from any web server (EC2 IP, domain, or localhost), route relative to the server origin.
const API_URL = (typeof window !== "undefined" && window.location && window.location.origin && !window.location.origin.startsWith("file:"))
  ? window.location.origin
  : "http://localhost:3000";

const USE_MOCK = false;
const DEMO_KEY = "demo-key";
