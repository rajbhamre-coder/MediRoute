/**
 * MediRoute Hardcoded Demo User Profile
 * Used when user clicks "Use Demo" - no AWS calls required.
 */
(function (global) {
  "use strict";

  const DEMO_USER = {
    userId: "demo-user-identity-pune-7788",
    email: "demo.patient@mediroute.org",
    fullName: "Rahul Sharma",
    age: 52,
    weight: 78,
    gender: "Male",
    pregnancyStatus: "Not applicable",
    bloodGroup: "B+",
    allergies: ["Penicillin", "Sulfa drugs", "Shellfish"],
    allergiesOther: "Severe anaphylaxis to Penicillin injections",
    medicines: ["Blood thinners (Warfarin)", "Metformin (Insulin/Diabetes)", "Amlodipine (Heart/BP)"],
    medicinesOther: "Warfarin 5mg daily at night",
    conditions: ["Hypertension (High BP)", "Diabetes", "Heart Disease"],
    conditionsOther: "Mild dyslipidemia under treatment",
    pastSurgeries: [
      { illness: "Heart attack (Myocardial Infarction)", year: "2020" },
      { illness: "Coronary Angioplasty & Stent placement", year: "2022" }
    ],
    implants: ["Coronary Stent", "Metal implants"],
    implantsOther: "Drug-eluting cardiac stent in LAD artery",
    emergencyContactName: "Priya Sharma",
    emergencyContactPhone: "+91 98220 12345",
    emergencyContactRelation: "Spouse (Wife)",
    criticalAlerts: [
      "ALLERGY: Severe Penicillin anaphylaxis",
      "MEDICATION: Daily Blood Thinner (Warfarin 5mg) — High hemorrhage risk",
      "IMPLANT: Coronary Cardiac Stent in LAD artery"
    ],
    consentGranted: true,
    consentTimestamp: "2026-11-29T10:00:00.000Z",
    isSelfReported: true,
    profileComplete: true,
    isDemo: true
  };

  global.MediRouteDemoProfile = DEMO_USER;
})(typeof window !== "undefined" ? window : global);
