/*
 * MediRoute Backend Configuration
 *
 * 3 steps to go live with the AWS backend (API Gateway + Lambda + SNS):
 * 1. Paste your API Gateway invoke URL into API_URL below.
 * 2. Set USE_MOCK to false.
 * 3. Enable CORS on API Gateway for this site's origin and allow the
 *    x-demo-key header (plus Content-Type, GET, POST, PUT, OPTIONS).
 */
const API_URL  = "";        // paste the API Gateway invoke URL here later,
                            // e.g. https://xxxx.execute-api.<region>.amazonaws.com/<stage>
const USE_MOCK = true;      // set to false when the backend is live
const DEMO_KEY = "demo-key";
