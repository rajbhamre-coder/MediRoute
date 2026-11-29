const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" });
const ddb = DynamoDBDocumentClient.from(client);

const AMBULANCES_TABLE = process.env.AMBULANCES_TABLE || "Ambulances";
const EXPECTED_DEMO_KEY = process.env.DEMO_KEY || "mediroute-demo-2026";

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,x-demo-key",
    "Access-Control-Allow-Methods": "PUT,OPTIONS",
    "Content-Type": "application/json"
  };

  try {
    const reqHeaders = event.headers || {};
    const demoKey = reqHeaders["x-demo-key"] || reqHeaders["X-Demo-Key"];
    if (demoKey !== EXPECTED_DEMO_KEY) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Unauthorized: Invalid or missing x-demo-key" })
      };
    }

    const pathParameters = event.pathParameters || {};
    const path = event.requestContext?.http?.path || event.rawPath || event.path || "";
    const ambulanceId = pathParameters.id || path.split("/")[2];

    const body = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
    const { status, lat, lon } = body;

    const updateParts = [];
    const expAttrNames = {};
    const expAttrValues = {};

    if (status !== undefined) {
      updateParts.push("#s = :status");
      expAttrNames["#s"] = "status";
      expAttrValues[":status"] = status;
    }

    if (lat !== undefined && lon !== undefined) {
      updateParts.push("#lat = :lat, #lon = :lon");
      expAttrNames["#lat"] = "lat";
      expAttrNames["#lon"] = "lon";
      expAttrValues[":lat"] = Number(lat);
      expAttrValues[":lon"] = Number(lon);
    }

    if (updateParts.length === 0) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "No fields to update provided" })
      };
    }

    const result = await ddb.send(new UpdateCommand({
      TableName: AMBULANCES_TABLE,
      Key: { ambulanceId },
      UpdateExpression: "SET " + updateParts.join(", "),
      ExpressionAttributeNames: expAttrNames,
      ExpressionAttributeValues: expAttrValues,
      ReturnValues: "ALL_NEW"
    }));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(result.Attributes)
    };
  } catch (err) {
    console.error("updateAmbulance error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
