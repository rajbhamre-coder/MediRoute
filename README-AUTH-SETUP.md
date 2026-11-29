# MediRoute: AWS Cognito & DynamoDB Authentication & Medical Profile Setup Guide

This guide describes how to configure AWS Cognito and Amazon DynamoDB for MediRoute, enabling secure, serverless user authentication and self-reported emergency medical profile storage.

---

## 🏛️ Architecture & Security Model

- **Authentication**: AWS Cognito User Pool (Email-based sign-up, verification code, SRP/password authentication, forgot password flow).
- **Federated Authorization**: AWS Cognito Identity Pool exchanges verified Cognito tokens for temporary AWS STS credentials (`AccessKeyId`, `SecretKey`, `SessionToken`).
- **Direct Browser Storage**: The browser communicates directly with Amazon DynamoDB using the modular AWS SDK v3. No intermediate Lambda, API Gateway, Firebase, Google APIs, or third-party servers are used.
- **Row-Level Security (RLS)**: IAM fine-grained access control uses the `dynamodb:LeadingKeys` condition bound to `${cognito-identity.amazonaws.com:sub}`, guaranteeing that each user can only read, write, or delete their own medical record.
- **Privacy & Consent**: Separate explicit opt-in consent checkbox with ISO timestamp. Users can edit, log out, or permanently delete their data anytime.

---

## 🚀 Step-by-Step AWS Setup Guide

### 1. Create Cognito User Pool
1. Open the [AWS Cognito Console](https://console.aws.amazon.com/cognito/).
2. Click **Create user pool**.
3. **Step 1 - Configure sign-in experience**:
   - Provider types: **Cognito user pool**.
   - Cognito user pool sign-in options: Select **Email**.
4. **Step 2 - Configure security requirements**:
   - Password policy: **Cognito defaults** (minimum 8 characters, uppercase, lowercase, numbers, symbols).
   - Multi-factor authentication (MFA): **No MFA** (or optional).
   - User account recovery: Select **Email**.
5. **Step 3 - Configure sign-up experience**:
   - Self-registration: **Allow users to sign up themselves**.
   - Attribute verification: Select **Send email message, verify email address**.
6. **Step 4 - Configure message delivery**:
   - Email provider: **Send email with Cognito** (for testing/development) or Amazon SES.
7. **Step 5 - Integrate your app**:
   - User pool name: `MediRouteUserPool`.
   - Initial app client:
     - App client name: `MediRouteWebClient`.
     - Client secret: Select **Don't generate a client secret** (*Required for direct browser use*).
8. Click **Create user pool**. Note down the **User Pool ID** (e.g., `ap-southeast-2_XXXXXXX`) and **App Client ID**.

---

### 2. Create Cognito Identity Pool
1. In the Cognito Console, select **Identity pools** from the navigation drawer.
2. Click **Create identity pool**.
3. **Step 1 - Configure identity pool trust**:
   - User access: **Authenticated access**.
   - Authenticated identity sources: Select **Amazon Cognito user pool**.
4. **Step 2 - Configure permissions**:
   - Select **Create a new IAM role** for Authenticated role (e.g. `Cognito_MediRouteAuth_Role`).
5. **Step 3 - Connect identity providers**:
   - User Pool ID: Enter the User Pool ID from Step 1.
   - App Client ID: Enter the Client ID from Step 1.
6. Complete creation and note down the **Identity Pool ID** (e.g., `ap-southeast-2:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).

---

### 3. Create Amazon DynamoDB Table
1. Open the [Amazon DynamoDB Console](https://console.aws.amazon.com/dynamodbv2/).
2. Click **Create table**.
3. Configure the table:
   - **Table name**: `MediRouteMedicalProfiles`
   - **Partition key**: `userId` (Type: **String**)
   - **Sort key**: Leave empty.
   - Table settings: **Default settings** (or On-demand capacity).
4. Click **Create table**.

---

### 4. Configure IAM Role Policy (LeadingKeys RLS)
1. Open the [AWS IAM Console](https://console.aws.amazon.com/iam/).
2. Under **Roles**, locate the Authenticated Role created in Step 2 (e.g., `Cognito_MediRouteAuth_Role`).
3. Click **Add permissions** &rarr; **Create inline policy**.
4. Select the **JSON** tab and paste the following policy (replace `YOUR_AWS_REGION` and `YOUR_AWS_ACCOUNT_ID`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowDirectBrowserAccessToOwnMedicalProfileOnly",
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:YOUR_AWS_REGION:YOUR_AWS_ACCOUNT_ID:table/MediRouteMedicalProfiles",
      "Condition": {
        "ForAllValues:StringEquals": {
          "dynamodb:LeadingKeys": [
            "${cognito-identity.amazonaws.com:sub}"
          ]
        }
      }
    }
  ]
}
```

5. Name the policy `MediRouteDynamoDBLeadingKeysPolicy` and click **Create policy**.

> **Why this is secure**: `${cognito-identity.amazonaws.com:sub}` resolves to the user's unique Cognito Identity ID. DynamoDB rejects any read or write request where `userId != IdentityId`.

---

## ⚙️ Environment Variables Setup

Create a `.env` file in the project root:

```ini
PORT=3000

# AWS Cognito & DynamoDB Configuration
AWS_REGION=ap-southeast-2
COGNITO_USER_POOL_ID=ap-southeast-2_XXXXXXX
COGNITO_APP_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
COGNITO_IDENTITY_POOL_ID=ap-southeast-2:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
DYNAMODB_TABLE_NAME=MediRouteMedicalProfiles
```

> **Note**: These values are public client identifiers safely consumed by `@aws-sdk` in the browser via `/api/auth-config`. No secret keys are stored or exposed.

---

## 🧪 End-to-End Test Checklist

| # | Flow / Feature | Test Steps | Expected Result |
|---|---|---|---|
| 1 | **Log In Button (Navbar)** | Click "Log in" at top right navbar. | Hub opens displaying exactly 3 options: (1) Register / Sign In, (2) Use Demo, (3) Use as Guest. |
| 2 | **Cognito Registration** | Click Option 1 &rarr; fill email + 8+ char password &rarr; Submit. | Account created in Cognito; confirmation code tab appears with email display. |
| 3 | **Code Verification** | Enter 6-digit confirmation code &rarr; Click "Confirm & Continue". | Account confirmed; auto signs in and prompts Medical Profile Form (Step 3). Resend code button is functional. |
| 4 | **"I'll do it later" Path** | In profile form, click "I'll do it later". | Form closes; user redirected to home page; Profile button shows in navbar; Profile view shows "Profile 40% complete" badge with "Complete Profile" button. |
| 5 | **Medical Profile & Consent** | Reopen profile &rarr; Select blood group, tap allergy & medicine chips, enter emergency contact &rarr; Check opt-in consent &rarr; Save. | Profile is validated; consent timestamp is recorded; record is saved to DynamoDB under user's Identity ID partition key. |
| 6 | **Critical Alerts in RED** | View profile with Penicillin allergy, Warfarin blood thinner, or Cardiac stent. | Prominent RED banner (`CRITICAL EMERGENCY ALERTS`) appears at top of profile card highlighting high-risk factors. |
| 7 | **Self-Reported Badge** | Inspect user profile card. | Shows clear "VERIFIED USER • SELF-REPORTED" badge. |
| 8 | **Use Demo Mode** | Click "Log in" &rarr; Option 2: "Use Demo". | Sticky amber top banner appears ("DEMO MODE ACTIVE - Sample medical profile loaded"); Rahul Sharma's sample data loads (read-only); Exit Demo button reverts state. |
| 9 | **Use as Guest Mode** | Click "Log in" &rarr; Option 3: "Use as Guest" &rarr; Enter name & phone &rarr; Submit. | Guest pill appears in navbar ("Guest: Ramesh"); routes directly to emergency triage; data stored in `sessionStorage` only (no AWS calls). |
| 10 | **Emergency Pre-Arrival Summary** | Select condition (e.g. Heart Attack) & click "Confirm & Alert" on a hospital. | Pre-arrival emergency modal pops up showing hospital name, patient name, blood group, critical alerts, and medications; clicking "Confirm & Alert Hospital Now" dispatches without delay. Empty profile never delays routing. |
| 11 | **Profile Edit** | In profile view, click "Edit Medical Profile". | Populates form with existing profile data; allows updating and resaving to DynamoDB. |
| 12 | **Sign Out** | In profile view, click "Log Out". | Session cleared; avatar replaced with "Log in" button; guest/demo banners removed. |
| 13 | **Delete My Data & Account** | Click "Delete My Data & Account" & confirm prompt. | Calls DynamoDB DeleteItem for the user's item; revokes consent; signs out and clears session. |
