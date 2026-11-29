import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoUserAttribute
} from "amazon-cognito-identity-js";

import {
  CognitoIdentityClient,
  GetIdCommand,
  GetCredentialsForIdentityCommand
} from "@aws-sdk/client-cognito-identity";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  DeleteCommand
} from "@aws-sdk/lib-dynamodb";

function getCognitoPool(config) {
  return new CognitoUserPool({
    UserPoolId: config.userPoolId,
    ClientId: config.clientId
  });
}

function getCognitoUser(email, config) {
  const pool = getCognitoPool(config);
  return new CognitoUser({
    Username: email.trim().toLowerCase(),
    Pool: pool
  });
}

export const AWSAuth = {
  // --- COGNITO USER POOL METHODS ---
  signUp(email, password, config) {
    return new Promise((resolve, reject) => {
      const pool = getCognitoPool(config);
      const attributeList = [
        new CognitoUserAttribute({ Name: "email", Value: email.trim().toLowerCase() })
      ];
      pool.signUp(email.trim().toLowerCase(), password, attributeList, null, (err, result) => {
        if (err) return reject(err);
        resolve({
          user: result.user,
          userConfirmed: result.userConfirmed,
          userSub: result.userSub
        });
      });
    });
  },

  confirmSignUp(email, code, config) {
    return new Promise((resolve, reject) => {
      const user = getCognitoUser(email, config);
      const cleanCode = String(code || "").replace(/\D/g, "");
      user.confirmRegistration(cleanCode, true, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  },

  resendConfirmationCode(email, config) {
    return new Promise((resolve, reject) => {
      const user = getCognitoUser(email, config);
      user.resendConfirmationCode((err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  },

  signIn(email, password, config) {
    return new Promise((resolve, reject) => {
      const cleanEmail = email.trim().toLowerCase();
      const pool = getCognitoPool(config);

      const doAuth = (flowType, fallback) => {
        const user = new CognitoUser({
          Username: cleanEmail,
          Pool: pool
        });
        user.setAuthenticationFlowType(flowType);

        const authDetails = new AuthenticationDetails({
          Username: cleanEmail,
          Password: password
        });

        user.authenticateUser(authDetails, {
          onSuccess: (session) => {
            resolve({
              user,
              session,
              idToken: session.getIdToken().getJwtToken(),
              accessToken: session.getAccessToken().getJwtToken(),
              refreshToken: session.getRefreshToken().getToken()
            });
          },
          onFailure: (err) => {
            console.warn(`[Cognito] ${flowType} failed:`, err.name, err.message);
            if (typeof fallback === "function") {
              fallback();
            } else {
              reject(err);
            }
          },
          newPasswordRequired: () => {
            reject(new Error("New password required."));
          }
        });
      };

      // Try USER_PASSWORD_AUTH first (handles email usernames reliably), fallback to USER_SRP_AUTH
      doAuth("USER_PASSWORD_AUTH", () => {
        doAuth("USER_SRP_AUTH", null);
      });
    });
  },

  forgotPassword(email, config) {
    return new Promise((resolve, reject) => {
      const user = getCognitoUser(email, config);
      user.forgotPassword({
        onSuccess: (data) => resolve(data),
        onFailure: (err) => reject(err),
        inputVerificationCode: (data) => resolve(data)
      });
    });
  },

  confirmPassword(email, code, newPassword, config) {
    return new Promise((resolve, reject) => {
      const user = getCognitoUser(email, config);
      user.confirmPassword(code.trim(), newPassword, {
        onSuccess: () => resolve(true),
        onFailure: (err) => reject(err)
      });
    });
  },

  signOut(config) {
    const pool = getCognitoPool(config);
    const currentUser = pool.getCurrentUser();
    if (currentUser) {
      currentUser.signOut();
    }
  },

  getCurrentSession(config) {
    return new Promise((resolve, reject) => {
      const pool = getCognitoPool(config);
      const currentUser = pool.getCurrentUser();
      if (!currentUser) return resolve(null);

      currentUser.getSession((err, session) => {
        if (err || !session || !session.isValid()) {
          return resolve(null);
        }
        resolve({
          user: currentUser,
          username: currentUser.getUsername(),
          idToken: session.getIdToken().getJwtToken(),
          accessToken: session.getAccessToken().getJwtToken()
        });
      });
    });
  },

  // --- COGNITO IDENTITY POOL (AWS TEMPORARY CREDENTIALS) ---
  async getCredentialsFromIdentityPool(idToken, config) {
    const identityClient = new CognitoIdentityClient({ region: config.region });
    const loginKey = `cognito-idp.${config.region}.amazonaws.com/${config.userPoolId}`;

    const getIdCmd = new GetIdCommand({
      IdentityPoolId: config.identityPoolId,
      Logins: {
        [loginKey]: idToken
      }
    });
    const { IdentityId } = await identityClient.send(getIdCmd);

    const getCredsCmd = new GetCredentialsForIdentityCommand({
      IdentityId,
      Logins: {
        [loginKey]: idToken
      }
    });
    const credsRes = await identityClient.send(getCredsCmd);

    return {
      identityId: IdentityId,
      accessKeyId: credsRes.Credentials.AccessKeyId,
      secretAccessKey: credsRes.Credentials.SecretKey,
      sessionToken: credsRes.Credentials.SessionToken,
      expiration: credsRes.Credentials.Expiration
    };
  },

  // --- DYNAMODB DIRECT BROWSER OPERATIONS ---
  async getDynamoDBDocumentClient(credentials, region) {
    const ddbClient = new DynamoDBClient({
      region,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
        sessionToken: credentials.sessionToken
      }
    });
    return DynamoDBDocumentClient.from(ddbClient);
  },

  async loadMedicalProfile(identityId, credentials, config) {
    const docClient = await this.getDynamoDBDocumentClient(credentials, config.region);
    const cmd = new GetCommand({
      TableName: config.dynamoDbTable,
      Key: {
        userId: identityId
      }
    });
    const res = await docClient.send(cmd);
    return res.Item || null;
  },

  async saveMedicalProfile(identityId, profileData, credentials, config) {
    const docClient = await this.getDynamoDBDocumentClient(credentials, config.region);
    const item = {
      userId: identityId,
      ...profileData,
      updatedAt: new Date().toISOString()
    };
    const cmd = new PutCommand({
      TableName: config.dynamoDbTable,
      Item: item
    });
    await docClient.send(cmd);
    return item;
  },

  async deleteMedicalProfile(identityId, credentials, config) {
    const docClient = await this.getDynamoDBDocumentClient(credentials, config.region);
    const cmd = new DeleteCommand({
      TableName: config.dynamoDbTable,
      Key: {
        userId: identityId
      }
    });
    await docClient.send(cmd);
    return true;
  }
};

if (typeof window !== "undefined") {
  window.AWSAuthModule = AWSAuth;
}
