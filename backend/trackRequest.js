const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, GetCommand, ScanCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" });
const ddb = DynamoDBDocumentClient.from(client);

const REQUESTS_TABLE = process.env.REQUESTS_TABLE || "Requests";

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,x-demo-key",
    "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
    "Content-Type": "application/json"
  };

  try {
    const httpMethod = event.requestContext?.http?.method || event.httpMethod || "GET";
    const path = event.requestContext?.http?.path || event.rawPath || event.path || "";
    const pathParameters = event.pathParameters || {};

    // 1. Hospital Dashboard: GET /hospital/{id}/incoming
    if (path.includes("/incoming") && httpMethod === "GET") {
      const hospitalId = pathParameters.id || path.split("/")[2];

      const res = await ddb.send(new ScanCommand({
        TableName: REQUESTS_TABLE,
        FilterExpression: "hospitalId = :hid AND #s IN (:s1, :s2)",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: {
          ":hid": hospitalId,
          ":s1": "ALERTED",
          ":s2": "READY"
        }
      }));

      // Sort newest first
      const incoming = (res.Items || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(incoming)
      };
    }

    // 2. Hospital Acknowledgment: PUT /emergency/{id}/ack
    if (path.includes("/ack") && (httpMethod === "PUT" || httpMethod === "POST")) {
      const requestId = pathParameters.id || path.split("/")[2];

      const result = await ddb.send(new UpdateCommand({
        TableName: REQUESTS_TABLE,
        Key: { requestId },
        UpdateExpression: "SET #s = :ready, ackAt = :ackTime",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: {
          ":ready": "READY",
          ":ackTime": new Date().toISOString()
        },
        ReturnValues: "ALL_NEW"
      }));

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(result.Attributes)
      };
    }

    // 3. Patient Tracking: GET /emergency/{id}
    const requestId = pathParameters.id || path.split("/").pop();
    const result = await ddb.send(new GetCommand({
      TableName: REQUESTS_TABLE,
      Key: { requestId }
    }));

    if (!result.Item) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ error: "Request not found" })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(result.Item)
    };
  } catch (err) {
    console.error("trackRequest error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
