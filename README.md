# MediRoute 🚑

> **Live 24/7 Web Application**: [https://main.d275xuq1w01tkj.amplifyapp.com/](https://main.d275xuq1w01tkj.amplifyapp.com/)

Official project repository for **MediRoute** — Live Emergency Hospital Routing System built for the AWS Cloud Hackathon.

### 🌐 Live 24/7 Links
* **Patient Emergency Portal & Auth**: [https://main.d275xuq1w01tkj.amplifyapp.com/](https://main.d275xuq1w01tkj.amplifyapp.com/)
* **Hospital Staff Dashboard**: [https://main.d275xuq1w01tkj.amplifyapp.com/hospital.html](https://main.d275xuq1w01tkj.amplifyapp.com/hospital.html)
* **Ambulance Fleet Desk**: [https://main.d275xuq1w01tkj.amplifyapp.com/ambulance.html](https://main.d275xuq1w01tkj.amplifyapp.com/ambulance.html)

---

## Folder Structure

```text
mediroute/
├── backend/
│   ├── awsApi.js               # Node.js client module to access live AWS API Gateway
│   ├── index.mjs               # AWS Lambda consolidated handler (ap-southeast-2)
│   ├── lambda-consolidated.js  # CommonJS Lambda handler
│   ├── createRequest.js        # Lambda: Emergency request handler
│   ├── findHospitals.js        # Lambda: Hospital matching handler
│   ├── trackRequest.js         # Lambda: Request tracking handler
│   ├── updateHospital.js       # Lambda: Hospital status update
│   ├── updateAmbulance.js      # Lambda: Ambulance status update
│   └── server-local.js         # Offline mock server prototype
├── aws-setup/
│   ├── setup-aws.bat           # Automated AWS DynamoDB & SNS setup script
│   ├── lambda-policy.json      # IAM policy for Lambda role
│   ├── seed-hospitals.json     # Initial DynamoDB hospitals dataset
│   ├── seed-ambulances.json    # Initial DynamoDB ambulances dataset
│   └── console-seed-items.json # Console seed backup
├── frontend/                   # Web interface (Patient portal, Hospital dashboard, Ambulance desk)
├── database/
├── docs/
│   ├── ui-research.md
│   ├── db-research.md
│   └── decisions.md
├── prompts/
│   ├── frontend-prompts.md
│   ├── database-prompts.md
│   └── ui-prompts.md
├── package.json
├── server.js                   # Unified server (Static frontend + API routes + AWS Gateway proxy)
├── start.bat                   # Quick launcher
├── run-local.bat
└── README.md
```

## Running the Application

### 1. Start the Server
Double-click `start.bat` or run:
```bash
node server.js
```
The server will start at `http://localhost:3000`.

- **Patient Emergency Portal**: [http://localhost:3000/index.html](http://localhost:3000/index.html)
- **Hospital Staff Dashboard**: [http://localhost:3000/hospital.html](http://localhost:3000/hospital.html)
- **Ambulance Fleet Desk**: [http://localhost:3000/ambulance.html](http://localhost:3000/ambulance.html)
- **AWS API Gateway Health Check**: [http://localhost:3000/api/aws/status](http://localhost:3000/api/aws/status)

### 2. Accessing AWS API from the Backend
You can import and use `backend/awsApi.js` in any backend file or script:
```javascript
const awsApi = require("./backend/awsApi");

// Find hospitals matching emergency condition
const hospitals = await awsApi.getHospitals(-33.8688, 151.2093, "heart");

// Create emergency request
const emergency = await awsApi.createEmergency({
  condition: "heart",
  hospitalId: "H-101",
  userLoc: { lat: -33.8688, lon: 151.2093 }
});
```

## Ownership

- **Frontend (`frontend/`)**: Me
- **Backend & AWS Cloud (`backend/`, `aws-setup/`)**: Added from prototype
- **Database (`database/`)**: Siddharth
- **UI Research (`docs/ui-research.md`)**: Naman
