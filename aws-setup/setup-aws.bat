@echo off
setlocal enabledelayedexpansion

echo ======================================================
echo   MediRoute AWS us-east-1 Setup Script (Windows CMD)
echo ======================================================
echo.

set REGION=us-east-1
echo [1/5] Checking AWS CLI installation...
where aws >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] AWS CLI is not installed or not in PATH.
    echo Please install AWS CLI from: https://awscli.amazonaws.com/AWSCLIV2.msi
    echo Once installed, run 'aws configure' and then re-run this script.
    pause
    exit /b 1
)

echo [2/5] Creating DynamoDB Tables in %REGION%...

:: 1. Hospitals Table
aws dynamodb describe-table --table-name Hospitals --region %REGION% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Creating Hospitals table...
    aws dynamodb create-table ^
      --table-name Hospitals ^
      --attribute-definitions AttributeName=hospitalId,AttributeType=S ^
      --key-schema AttributeName=hospitalId,KeyType=HASH ^
      --billing-mode PAY_PER_REQUEST ^
      --region %REGION%
) else (
    echo Hospitals table already exists.
)

:: 2. Ambulances Table
aws dynamodb describe-table --table-name Ambulances --region %REGION% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Creating Ambulances table...
    aws dynamodb create-table ^
      --table-name Ambulances ^
      --attribute-definitions AttributeName=ambulanceId,AttributeType=S ^
      --key-schema AttributeName=ambulanceId,KeyType=HASH ^
      --billing-mode PAY_PER_REQUEST ^
      --region %REGION%
) else (
    echo Ambulances table already exists.
)

:: 3. Requests Table
aws dynamodb describe-table --table-name Requests --region %REGION% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Creating Requests table...
    aws dynamodb create-table ^
      --table-name Requests ^
      --attribute-definitions AttributeName=requestId,AttributeType=S ^
      --key-schema AttributeName=requestId,KeyType=HASH ^
      --billing-mode PAY_PER_REQUEST ^
      --region %REGION%

    echo Waiting 10 seconds for Requests table to become active...
    timeout /t 10 /nobreak >nul

    echo Enabling TTL on Requests table...
    aws dynamodb update-time-to-live ^
      --table-name Requests ^
      --time-to-live-specification "Enabled=true, AttributeName=ttl" ^
      --region %REGION%
) else (
    echo Requests table already exists.
)

echo.
echo [3/5] Creating SNS Pre-Alert Topic in %REGION%...
for /f "tokens=*" %%a in ('aws sns create-topic --name hospital-prealert --region %REGION% --query "TopicArn" --output text') do set TOPIC_ARN=%%a
echo Created SNS Topic: !TOPIC_ARN!

set /p USER_EMAIL="Enter your email to receive hospital pre-arrival alerts (or press Enter to skip): "
if not "!USER_EMAIL!"=="" (
    echo Subscribing !USER_EMAIL! to !TOPIC_ARN!...
    aws sns subscribe ^
      --topic-arn "!TOPIC_ARN!" ^
      --protocol email ^
      --notification-endpoint "!USER_EMAIL!" ^
      --region %REGION%
    echo Check your email inbox to confirm the subscription!
)

echo.
echo [4/5] Seeding data into DynamoDB...
aws dynamodb batch-write-item --request-items file://seed-hospitals.json --region %REGION%
aws dynamodb batch-write-item --request-items file://seed-ambulances.json --region %REGION%
echo Data seeding complete.

echo.
echo ======================================================
echo   Setup completed successfully in region %REGION%!
echo   SNS Topic ARN: !TOPIC_ARN!
echo ======================================================
pause
