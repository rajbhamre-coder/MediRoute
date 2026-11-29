/*
 * MediRoute Backend Configuration
 *
 * Configured to connect through the MediRoute unified backend server (port 3000),
 * which securely proxies and interfaces with live AWS API Gateway (ap-southeast-2).
 */
const AWS_GATEWAY_URL = "https://vtt7dsqsw8.execute-api.ap-southeast-2.amazonaws.com";
const API_URL = (typeof window !== "undefined" && window.location && window.location.origin && window.location.origin !== "null" && !window.location.origin.startsWith("file:"))
  ? window.location.origin
  : "http://localhost:3000";
const USE_MOCK = false;
const DEMO_KEY = "demo-key";
