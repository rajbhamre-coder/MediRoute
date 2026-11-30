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

// AWS Amazon Location Service Configuration (ap-southeast-2 Sydney)
const AWS_LOCATION_CONFIG = {
  region: "ap-southeast-2",
  apiKey: "v1.public.eyJqdGkiOiI3MTFhMDc0Yy1jYTVmLTQ1OWUtYWY2Ni1kZDE0ZDA5OWE4OTAifX32fJ84tG0IZtBTKYs4NwGcbX7ZUJSyeuep_ouMFCtggpm8KmaSQ72IZof9UyPY4CuqjpixV7qGWYUDkwMaStI6S7N4Lp_D9tTcz9qb6XRGi_ocinPsw06jGxIcYfJzWwTrEJhkZOR94sFu-7pAY2TzQSM7NToG5m-ttnHb3sfBGMVVvPVno7kwWlRjyNZTlrdpqHf9-G9D8_RdHWVFCsudGyWu2zn4FjEOa6yF0FBmPcrXZN7SrcqaQMyMHBtBz0iYrYABvcqMuxlXE8H9zU0UpFu_Q0vGfDHGdFAyeTxHAUmbOy84m-DixrxQndXrHm8mSGZTnkty2WrqaCtX10Q.ZTA2OTdiZTItNzgyYy00YWI5LWFmODQtZjdkYmJkODNkMmFh",
  style: "Standard"
};
