/**
 * MediRoute Authentication & Medical Profile Controller
 * Implements AWS Cognito User Pool, Cognito Identity Pool, Direct Browser DynamoDB, Demo & Guest modes.
 */
(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    MODE: "mediroute_auth_mode",
    GUEST: "mediroute_guest_data",
    LOCAL_PROFILE: "mediroute_cached_profile"
  };

  // Default AWS Config (directly set to active AWS User Pool)
  let awsConfig = {
    region: "ap-southeast-2",
    userPoolId: "ap-southeast-2_DIXIXjZph",
    clientId: "5638u8inv2e4a2umekqf6lkshp",
    identityPoolId: "ap-southeast-2:00000000-0000-0000-0000-000000000000",
    dynamoDbTable: "MediRouteMedicalProfiles"
  };

  // Controller State
  const state = {
    mode: "logged_out", // 'logged_out' | 'authenticated' | 'demo' | 'guest'
    user: null,
    cognitoSession: null,
    identityCredentials: null,
    profile: null,
    guestData: null,
    tempEmail: "",
    isProfileFormSkipped: false
  };

  function getAuthModule() {
    if (typeof window !== "undefined") {
      if (window.AWSAuthModule) return window.AWSAuthModule;
      if (window.AWSAuthExport && window.AWSAuthExport.AWSAuth) return window.AWSAuthExport.AWSAuth;
    }
    if (typeof global !== "undefined") {
      if (global.AWSAuthModule) return global.AWSAuthModule;
      if (global.AWSAuthExport && global.AWSAuthExport.AWSAuth) return global.AWSAuthExport.AWSAuth;
    }
    return null;
  }

  function escapeHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // --- 1. CONFIG LOADING ---
  async function loadAwsConfig() {
    try {
      const res = await fetch("/api/auth-config");
      if (res.ok) {
        const data = await res.json();
        if (data.userPoolId) awsConfig.userPoolId = data.userPoolId;
        if (data.clientId) awsConfig.clientId = data.clientId;
        if (data.region) awsConfig.region = data.region;
        if (data.identityPoolId) awsConfig.identityPoolId = data.identityPoolId;
        if (data.dynamoDbTable) awsConfig.dynamoDbTable = data.dynamoDbTable;
      }
    } catch (_) {
      // Use defaults
    }
  }

  // --- 2. CRITICAL ALERTS EXTRACTION ---
  function extractCriticalAlerts(profile) {
    if (!profile) return [];
    const alerts = [];

    // Allergies
    const allergiesList = Array.isArray(profile.allergies) ? profile.allergies.filter(a => !a.toLowerCase().includes("none") && !a.toLowerCase().includes("not sure")) : [];
    if (allergiesList.length > 0 || (profile.allergiesOther && !profile.allergiesOther.toLowerCase().includes("none"))) {
      const allText = allergiesList.concat(profile.allergiesOther || []).filter(Boolean).join(", ");
      alerts.push("⚠️ CRITICAL ALLERGIES: " + allText);
    }

    // Blood thinners
    const medsList = Array.isArray(profile.medicines) ? profile.medicines : [];
    const hasBloodThinner = medsList.some(m => m.toLowerCase().includes("thinner") || m.toLowerCase().includes("warfarin") || m.toLowerCase().includes("aspirin") || m.toLowerCase().includes("heparin")) ||
      (profile.medicinesOther && (profile.medicinesOther.toLowerCase().includes("thinner") || profile.medicinesOther.toLowerCase().includes("warfarin")));
    if (hasBloodThinner) {
      alerts.push("🩸 BLEEDING RISK: Patient on active blood thinners / anticoagulants");
    }

    // Implants (Pacemaker, Stents, Metal)
    const implantsList = Array.isArray(profile.implants) ? profile.implants.filter(i => !i.toLowerCase().includes("no implant") && !i.toLowerCase().includes("not sure")) : [];
    if (implantsList.length > 0 || profile.implantsOther) {
      const text = implantsList.concat(profile.implantsOther || []).filter(Boolean).join(", ");
      alerts.push("⚡ IMPLANT WARNING (Defibrillator / MRI caution): " + text);
    }

    return alerts;
  }

  // --- 3. DYNAMODB DIRECT INTEGRATION ---
  async function syncProfileFromDynamoDB() {
    if (!getAuthModule() || !state.identityCredentials || !state.identityCredentials.identityId) {
      return null;
    }
    try {
      const loaded = await getAuthModule().loadMedicalProfile(
        state.identityCredentials.identityId,
        state.identityCredentials,
        awsConfig
      );
      if (loaded) {
        state.profile = loaded;
        state.isProfileFormSkipped = !loaded.consentGranted;
        localStorage.setItem(STORAGE_KEYS.LOCAL_PROFILE, JSON.stringify(loaded));
        return loaded;
      }
    } catch (err) {
      console.warn("Could not query DynamoDB directly:", err.message);
      // Fallback to local cached profile if available
      const cached = localStorage.getItem(STORAGE_KEYS.LOCAL_PROFILE);
      if (cached) {
        try { state.profile = JSON.parse(cached); } catch (_) {}
      }
    }
    return state.profile;
  }

  async function saveProfileToDynamoDB(profileData) {
    const alerts = extractCriticalAlerts(profileData);
    const enriched = {
      ...profileData,
      criticalAlerts: alerts,
      isSelfReported: true,
      profileComplete: true,
      updatedAt: new Date().toISOString()
    };

    if (state.mode === "authenticated" && getAuthModule() && state.identityCredentials) {
      await getAuthModule().saveMedicalProfile(
        state.identityCredentials.identityId,
        enriched,
        state.identityCredentials,
        awsConfig
      );
    }

    state.profile = enriched;
    state.isProfileFormSkipped = false;
    localStorage.setItem(STORAGE_KEYS.LOCAL_PROFILE, JSON.stringify(enriched));
    return enriched;
  }

  async function deleteProfileFromDynamoDB() {
    if (state.mode === "authenticated" && getAuthModule() && state.identityCredentials) {
      try {
        await getAuthModule().deleteMedicalProfile(
          state.identityCredentials.identityId,
          state.identityCredentials,
          awsConfig
        );
      } catch (err) {
        console.warn("DynamoDB delete notice:", err.message);
      }
    }
    state.profile = null;
    localStorage.removeItem(STORAGE_KEYS.LOCAL_PROFILE);
  }

  // --- 4. SESSION RESTORATION ---
  async function restoreSession() {
    // Check Demo Mode
    if (sessionStorage.getItem(STORAGE_KEYS.MODE) === "demo") {
      enableDemoMode();
      return;
    }

    // Check Guest Mode
    const guestRaw = sessionStorage.getItem(STORAGE_KEYS.GUEST);
    if (guestRaw) {
      try {
        state.guestData = JSON.parse(guestRaw);
        state.mode = "guest";
        updateNavbarUI();
        return;
      } catch (_) {}
    }

    // Check AWS Cognito session
    if (getAuthModule() && awsConfig.userPoolId && awsConfig.clientId) {
      try {
        const sessionData = await getAuthModule().getCurrentSession(awsConfig);
        if (sessionData && sessionData.idToken) {
          state.user = sessionData.user;
          state.cognitoSession = sessionData;
          state.mode = "authenticated";

          // Get Identity Pool credentials for direct DynamoDB access
          if (awsConfig.identityPoolId) {
            try {
              state.identityCredentials = await getAuthModule().getCredentialsFromIdentityPool(
                sessionData.idToken,
                awsConfig
              );
              await syncProfileFromDynamoDB();
            } catch (credErr) {
              console.warn("Identity Pool credentials:", credErr.message);
            }
          }
          updateNavbarUI();
          return;
        }
      } catch (err) {
        console.warn("Cognito session check:", err.message);
      }
    }

    state.mode = "logged_out";
    updateNavbarUI();
  }

  // --- 5. DEMO & GUEST MODES ---
  function enableDemoMode() {
    state.mode = "demo";
    sessionStorage.setItem(STORAGE_KEYS.MODE, "demo");
    state.profile = { ...(global.MediRouteDemoProfile || {}) };
    updateNavbarUI();
    showDemoBanner();
  }

  function exitDemoMode() {
    state.mode = "logged_out";
    sessionStorage.removeItem(STORAGE_KEYS.MODE);
    state.profile = null;
    hideDemoBanner();
    updateNavbarUI();
  }

  function enableGuestMode(name, phone) {
    state.mode = "guest";
    state.guestData = {
      fullName: name || "Guest Patient",
      emergencyContactPhone: phone || "",
      isGuest: true
    };
    sessionStorage.setItem(STORAGE_KEYS.GUEST, JSON.stringify(state.guestData));
    updateNavbarUI();
  }

  // --- 6. NAVBAR UI UPDATES ---
  function updateNavbarUI() {
    const loginBtn = document.getElementById("auth-login-btn");
    const profileWrap = document.getElementById("auth-profile-wrap");
    const profileInitials = document.getElementById("auth-profile-initials");
    const guestBanner = document.getElementById("auth-guest-pill");

    if (!loginBtn || !profileWrap) return;

    if (state.mode === "logged_out") {
      loginBtn.style.display = "inline-flex";
      profileWrap.style.display = "none";
      if (guestBanner) guestBanner.style.display = "none";
      hideDemoBanner();
    } else if (state.mode === "demo") {
      loginBtn.style.display = "none";
      profileWrap.style.display = "inline-flex";
      if (profileInitials) profileInitials.textContent = "RS";
      if (guestBanner) guestBanner.style.display = "none";
      showDemoBanner();
    } else if (state.mode === "guest") {
      loginBtn.style.display = "none";
      profileWrap.style.display = "inline-flex";
      if (profileInitials) profileInitials.textContent = (state.guestData?.fullName || "G").charAt(0).toUpperCase();
      if (guestBanner) {
        guestBanner.style.display = "inline-flex";
        guestBanner.textContent = "Guest: " + (state.guestData?.fullName || "Patient");
      }
      hideDemoBanner();
    } else {
      // Authenticated
      loginBtn.style.display = "none";
      profileWrap.style.display = "inline-flex";
      const name = state.profile?.fullName || state.cognitoSession?.username || "User";
      if (profileInitials) {
        profileInitials.textContent = name.substring(0, 2).toUpperCase();
      }
      if (guestBanner) guestBanner.style.display = "none";
      hideDemoBanner();
    }
  }

  function showDemoBanner() {
    let banner = document.getElementById("demo-mode-top-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "demo-mode-top-banner";
      banner.className = "demo-top-banner";
      banner.innerHTML = `
        <div class="container demo-banner-content">
          <span>🧪 <strong>DEMO MODE ACTIVE</strong> — Sample medical profile loaded (Self-Reported). No AWS calls or login required.</span>
          <button type="button" id="exit-demo-btn" class="btn btn-sm btn-outline-white">Exit Demo</button>
        </div>
      `;
      document.body.prepend(banner);
      document.getElementById("exit-demo-btn").addEventListener("click", exitDemoMode);
    }
    banner.style.display = "block";
  }

  function hideDemoBanner() {
    const banner = document.getElementById("demo-mode-top-banner");
    if (banner) banner.style.display = "none";
  }

  // --- 7. MODALS CONTROLLER ---
  function syncPregnancyFieldVisibility() {
    const genderSelect = document.getElementById("med-gender");
    const pregnancyGroup = document.getElementById("med-pregnancy-group");
    const pregnancySelect = document.getElementById("med-pregnancy");
    if (!genderSelect || !pregnancyGroup) return;

    const isFemale = genderSelect.value === "Female";
    pregnancyGroup.style.display = isFemale ? "" : "none";
    if (!isFemale && pregnancySelect) {
      pregnancySelect.value = "None";
    }
  }

  function openModal(modalId) {
    closeAllModals();
    if (modalId === "modal-profile-form") {
      syncPregnancyFieldVisibility();
    }
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    }
  }

  function closeAllModals() {
    document.querySelectorAll(".auth-modal-overlay").forEach(m => {
      m.classList.remove("is-open");
      m.setAttribute("aria-hidden", "true");
    });
    document.body.style.overflow = "";
  }

  function showModalTab(tabId) {
    document.querySelectorAll(".auth-tab-panel").forEach(p => p.classList.remove("is-active"));
    const active = document.getElementById(tabId);
    if (active) active.classList.add("is-active");
    if (tabId === "tab-login-form" && state.tempEmail) {
      const loginEmailInput = document.getElementById("login-email");
      if (loginEmailInput && !loginEmailInput.value) loginEmailInput.value = state.tempEmail;
    }
  }

  function setAuthFeedback(message, type = "error") {
    const fb = document.getElementById("auth-feedback");
    if (!fb) return;
    if (!message) {
      fb.innerHTML = "";
      fb.style.display = "none";
      return;
    }
    fb.className = `alert-banner ${type === "error" ? "alert-error" : "alert-success"}`;
    fb.innerHTML = escapeHtml(message);
    fb.style.display = "block";
  }

  // --- 8. CHIPS HANDLER ---
  function initChipSelectors() {
    document.querySelectorAll(".med-chip-group").forEach(group => {
      const isMulti = group.getAttribute("data-multi") === "true";
      group.querySelectorAll(".chip-btn").forEach(chip => {
        chip.addEventListener("click", () => {
          const isNone = chip.getAttribute("data-value")?.toLowerCase().includes("none") ||
            chip.getAttribute("data-value")?.toLowerCase().includes("not sure") ||
            chip.getAttribute("data-value")?.toLowerCase().includes("don't know");

          if (isMulti) {
            if (isNone) {
              // Unselect all other chips in group
              group.querySelectorAll(".chip-btn").forEach(c => c.classList.remove("is-selected"));
              chip.classList.add("is-selected");
            } else {
              // Deselect the 'none' chip
              group.querySelectorAll(".chip-btn").forEach(c => {
                const val = c.getAttribute("data-value")?.toLowerCase() || "";
                if (val.includes("none") || val.includes("not sure")) c.classList.remove("is-selected");
              });
              chip.classList.toggle("is-selected");
            }
          } else {
            // Single select
            group.querySelectorAll(".chip-btn").forEach(c => c.classList.remove("is-selected"));
            chip.classList.add("is-selected");
          }
        });
      });
    });
  }

  function getSelectedChips(groupId) {
    const group = document.getElementById(groupId);
    if (!group) return [];
    return Array.from(group.querySelectorAll(".chip-btn.is-selected")).map(c => c.getAttribute("data-value") || c.textContent.trim());
  }

  function setSelectedChips(groupId, values) {
    const group = document.getElementById(groupId);
    if (!group || !Array.isArray(values)) return;
    group.querySelectorAll(".chip-btn").forEach(c => {
      const val = c.getAttribute("data-value") || c.textContent.trim();
      c.classList.toggle("is-selected", values.includes(val));
    });
  }

  function formatPastSurgeries(surgeries, surgeriesOther) {
    const parts = [];
    if (Array.isArray(surgeries)) {
      surgeries.forEach(s => {
        if (typeof s === "object" && s !== null) {
          parts.push(`${s.illness || ""}${s.year ? ` (${s.year})` : ""}`);
        } else if (typeof s === "string" && !s.toLowerCase().includes("none") && !s.toLowerCase().includes("not sure")) {
          parts.push(s);
        }
      });
    }
    if (surgeriesOther) parts.push(surgeriesOther);
    return parts.length > 0 ? parts.join(", ") : "None reported";
  }

  // --- 9. PROFILE RENDERING ---
  function renderProfileView() {
    const profile = state.profile || (state.mode === "guest" ? state.guestData : null);
    const container = document.getElementById("profile-display-card");
    if (!container) return;

    if (!profile) {
      container.innerHTML = `
        <div class="empty-profile-state">
          <p>No medical profile saved yet.</p>
          <button type="button" id="start-fill-profile-btn" class="btn btn-primary">Create Medical Profile</button>
        </div>
      `;
      document.getElementById("start-fill-profile-btn")?.addEventListener("click", () => {
        openModal("modal-profile-form");
      });
      return;
    }

    const alerts = extractCriticalAlerts(profile);
    const alertsHtml = alerts.length > 0 ? `
      <div class="critical-alerts-box" role="alert">
        <h4 class="critical-alerts-title">🚨 CRITICAL EMERGENCY ALERTS (Prioritized for Triage)</h4>
        <ul class="critical-alerts-list">
          ${alerts.map(a => `<li>${escapeHtml(a)}</li>`).join("")}
        </ul>
      </div>
    ` : "";

    const incompleteHtml = state.isProfileFormSkipped ? `
      <div class="profile-incomplete-banner">
        <div>
          <strong>Profile 40% complete</strong>
          <p>Add allergies, blood group and emergency contact for immediate triage support.</p>
        </div>
        <button type="button" id="complete-profile-now-btn" class="btn btn-sm btn-primary">Complete Profile</button>
      </div>
    ` : "";

    container.innerHTML = `
      ${alertsHtml}
      ${incompleteHtml}
      <div class="profile-header-card">
        <div class="profile-user-info">
          <h3>${escapeHtml(profile.fullName || "User")}</h3>
          <span class="badge ${state.mode === "demo" ? "badge-primary" : "badge-ready"}">
            ${state.mode === "demo" ? "DEMO DATA" : state.mode === "guest" ? "GUEST SESSION" : "VERIFIED USER"} • SELF-REPORTED
          </span>
        </div>
        <div class="profile-blood-pill">
          <span>Blood Group</span>
          <strong>${escapeHtml(profile.bloodGroup || "Not specified")}</strong>
        </div>
      </div>

      <div class="profile-grid-details">
        <div class="profile-detail-item">
          <span>Age & Weight</span>
          <strong>${escapeHtml(profile.age ? profile.age + " yrs" : "—")}, ${escapeHtml(profile.weight ? profile.weight + " kg" : "—")}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Gender</span>
          <strong>${escapeHtml(profile.gender || "—")}${profile.gender === "Female" && profile.pregnancyStatus && profile.pregnancyStatus !== "None" ? ` (${escapeHtml(profile.pregnancyStatus)})` : ""}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Known Allergies</span>
          <strong>${escapeHtml(Array.isArray(profile.allergies) && profile.allergies.length > 0 ? profile.allergies.join(", ") : (profile.allergiesOther || "None reported"))}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Current Medicines</span>
          <strong>${escapeHtml(Array.isArray(profile.medicines) && profile.medicines.length > 0 ? profile.medicines.join(", ") : (profile.medicinesOther || "None reported"))}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Ongoing Conditions</span>
          <strong>${escapeHtml(Array.isArray(profile.conditions) && profile.conditions.length > 0 ? profile.conditions.join(", ") : (profile.conditionsOther || "None diagnosed"))}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Major Illnesses & Surgeries</span>
          <strong>${escapeHtml(formatPastSurgeries(profile.pastSurgeries, profile.pastSurgeriesOther))}</strong>
        </div>
        <div class="profile-detail-item">
          <span>Implants & Devices</span>
          <strong>${escapeHtml(Array.isArray(profile.implants) && profile.implants.length > 0 ? profile.implants.join(", ") : (profile.implantsOther || "None reported"))}</strong>
        </div>
        <div class="profile-detail-item" style="grid-column: 1 / -1;">
          <span>Emergency Contact</span>
          <strong>${escapeHtml(profile.emergencyContactName || "—")} (${escapeHtml(profile.emergencyContactRelation || "Contact")}) — <a href="tel:${escapeHtml(profile.emergencyContactPhone || "")}">${escapeHtml(profile.emergencyContactPhone || "No phone listed")}</a></strong>
        </div>
        ${profile.consentTimestamp ? `
          <div class="profile-consent-meta" style="grid-column: 1 / -1;">
            🔒 Opt-in Consent active since ${new Date(profile.consentTimestamp).toLocaleDateString()} ${new Date(profile.consentTimestamp).toLocaleTimeString()}. Storage restricted by AWS Cognito IAM LeadingKeys policy.
          </div>
        ` : ""}
      </div>
    `;

    document.getElementById("complete-profile-now-btn")?.addEventListener("click", () => {
      openModal("modal-profile-form");
    });
  }

  // --- 10. PRE-ARRIVAL SUMMARY MODAL (EMERGENCY INTEGRATION) ---
  function showEmergencyPreArrivalSummary(hospital, onConfirm) {
    const profile = state.profile || (state.mode === "guest" ? state.guestData : null);
    const modal = document.getElementById("modal-emergency-summary");
    if (!modal) {
      if (typeof onConfirm === "function") onConfirm();
      return;
    }

    const alerts = profile ? extractCriticalAlerts(profile) : [];
    const alertsBox = document.getElementById("summary-critical-alerts");
    if (alertsBox) {
      if (alerts.length > 0) {
        alertsBox.style.display = "block";
        alertsBox.innerHTML = `
          <strong>🚨 CRITICAL ALERTS TRANSMITTING TO ER:</strong>
          <ul>${alerts.map(a => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
        `;
      } else {
        alertsBox.style.display = "none";
      }
    }

    document.getElementById("summary-hospital-name").textContent = hospital.name;
    document.getElementById("summary-patient-name").textContent = profile?.fullName || "Unspecified Patient";
    document.getElementById("summary-blood-group").textContent = profile?.bloodGroup || "Unknown";
    document.getElementById("summary-allergies").textContent = Array.isArray(profile?.allergies) && profile.allergies.length > 0 ? profile.allergies.join(", ") : "None reported";
    document.getElementById("summary-medicines").textContent = Array.isArray(profile?.medicines) && profile.medicines.length > 0 ? profile.medicines.join(", ") : "None reported";

    const confirmBtn = document.getElementById("summary-confirm-dispatch-btn");
    confirmBtn.onclick = () => {
      closeAllModals();
      if (typeof onConfirm === "function") onConfirm();
    };

    openModal("modal-emergency-summary");
  }

  // --- 11. BIND EVENT LISTENERS ---
  function init() {
    loadAwsConfig();
    restoreSession();
    initChipSelectors();
    syncPregnancyFieldVisibility();
    document.getElementById("med-gender")?.addEventListener("change", syncPregnancyFieldVisibility);

    // Open Main Auth Modal
    document.getElementById("auth-login-btn")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-auth-select");
      openModal("modal-auth-hub");
    });

    // Profile View Button
    document.getElementById("auth-profile-wrap")?.addEventListener("click", () => {
      renderProfileView();
      openModal("modal-profile-view");
    });

    // Close buttons
    document.querySelectorAll(".modal-close-trigger").forEach(btn => {
      btn.addEventListener("click", closeAllModals);
    });

    // --- 3 MAIN OPTIONS ---
    // Option A: Register / Sign In Tab
    document.getElementById("opt-open-register")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-register-form");
    });

    document.getElementById("link-switch-to-login")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-login-form");
    });

    document.getElementById("link-switch-to-register")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-register-form");
    });

    document.getElementById("link-forgot-password")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-forgot-password");
    });

    document.getElementById("btn-back-to-select")?.addEventListener("click", () => {
      showModalTab("tab-auth-select");
    });

    document.querySelectorAll(".modal-back-to-options").forEach(btn => {
      btn.addEventListener("click", () => {
        setAuthFeedback("");
        showModalTab("tab-auth-select");
      });
    });

    // Option B: Demo Mode
    document.getElementById("opt-use-demo")?.addEventListener("click", () => {
      closeAllModals();
      enableDemoMode();
    });

    // Option C: Guest Mode
    document.getElementById("opt-use-guest")?.addEventListener("click", () => {
      setAuthFeedback("");
      showModalTab("tab-guest-form");
    });

    document.getElementById("form-guest")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("guest-name-input")?.value.trim() || "Guest Patient";
      const phone = document.getElementById("guest-phone-input")?.value.trim() || "";
      enableGuestMode(name, phone);
      closeAllModals();
      // Scroll directly to emergency finder
      document.getElementById("finder")?.scrollIntoView({ behavior: "smooth" });
    });

    // --- REGISTER SUBMIT (COGNITO) ---
    document.getElementById("form-register")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthFeedback("");
      const email = document.getElementById("reg-email").value.trim();
      const password = document.getElementById("reg-password").value;
      const confirmPass = document.getElementById("reg-confirm-password").value;

      if (!email || !password) {
        setAuthFeedback("Please fill in email and password.");
        return;
      }
      if (password !== confirmPass) {
        setAuthFeedback("Passwords do not match.");
        return;
      }
      if (password.length < 8) {
        setAuthFeedback("Password must be at least 8 characters long.");
        return;
      }

      const submitBtn = document.getElementById("reg-submit-btn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating Account in AWS...";

      try {
        if (!getAuthModule()) {
          throw new Error("AWS authentication module is still initializing. Please wait a moment and retry.");
        }
        if (!awsConfig.userPoolId || !awsConfig.clientId) {
          throw new Error("AWS Cognito User Pool is not configured in client.");
        }

        console.log("[Cognito] Sending real sign up request to AWS for:", email, "in User Pool:", awsConfig.userPoolId);
        const signUpResult = await getAuthModule().signUp(email, password, awsConfig);
        console.log("[Cognito] Real sign up accepted by AWS:", signUpResult);

        state.tempEmail = email;
        state.tempPassword = password;
        showModalTab("tab-verify-code");
        document.getElementById("verify-email-display").textContent = email;
        setAuthFeedback("AWS Cognito confirmation code sent! Please check your email inbox and spam folder.", "success");
      } catch (err) {
        console.error("[Cognito] Real Sign Up Error:", err);
        setAuthFeedback(err.message || "Failed to create account in AWS Cognito.");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Register";
      }
    });

    // --- VERIFICATION CODE SUBMIT (REAL AWS COGNITO) ---
    document.getElementById("form-verify-code")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthFeedback("");
      const rawCode = document.getElementById("verification-code-input").value;
      const code = rawCode.replace(/\D/g, ""); // Strip any spaces, hyphens, or formatting
      if (!code || code.length < 6) {
        setAuthFeedback("Please enter the complete 6-digit confirmation code.");
        return;
      }

      const btn = document.getElementById("verify-submit-btn");
      btn.disabled = true;
      btn.textContent = "Verifying with AWS...";

      try {
        if (!getAuthModule() || !awsConfig.userPoolId) {
          throw new Error("AWS Cognito is not configured.");
        }

        console.log("[Cognito] Submitting confirmation code to AWS for:", state.tempEmail, "code:", code);
        await getAuthModule().confirmSignUp(state.tempEmail, code, awsConfig);
        console.log("[Cognito] Account confirmed by AWS!");

        // Auto sign-in after verification (safe-guarded so auto-login failure does not fail confirmation)
        let signedIn = false;
        if (state.tempPassword) {
          try {
            const authResult = await getAuthModule().signIn(state.tempEmail, state.tempPassword, awsConfig);
            state.user = authResult.user;
            state.cognitoSession = authResult;
            state.mode = "authenticated";
            signedIn = true;

            if (awsConfig.identityPoolId && !awsConfig.identityPoolId.includes("00000000")) {
              try {
                state.identityCredentials = await getAuthModule().getCredentialsFromIdentityPool(
                  authResult.idToken,
                  awsConfig
                );
              } catch (credErr) {
                console.warn("Identity Pool credentials skipped:", credErr);
              }
            }
          } catch (signInErr) {
            console.warn("[Cognito] Auto-signin after verification skipped:", signInErr);
          }
        }

        if (signedIn) {
          updateNavbarUI();
          closeAllModals();
          // Step 3: Open Medical Profile Form
          openModal("modal-profile-form");
        } else {
          setAuthFeedback("Account confirmed successfully! Please sign in with your password.", "success");
          setTimeout(() => {
            showModalTab("tab-login-form");
          }, 800);
        }
      } catch (err) {
        console.error("[Cognito] Verification code error:", err);
        const errMsg = err.message || "";
        if (errMsg.includes("Current status is CONFIRMED") || errMsg.includes("User cannot be confirmed")) {
          setAuthFeedback("Account is already verified in AWS! Please log in below.", "success");
          setTimeout(() => showModalTab("tab-login-form"), 1200);
        } else {
          setAuthFeedback(errMsg || "Invalid verification code entered.");
        }
      } finally {
        btn.disabled = false;
        btn.textContent = "Confirm & Verify";
      }
    });

    // Resend Code (REAL AWS COGNITO)
    document.getElementById("btn-resend-code")?.addEventListener("click", async () => {
      try {
        if (!state.tempEmail) {
          throw new Error("No pending registration found. Please register first.");
        }
        if (!getAuthModule() || !awsConfig.userPoolId) {
          throw new Error("AWS Cognito is not configured.");
        }
        console.log("[Cognito] Requesting new code from AWS for:", state.tempEmail);
        await getAuthModule().resendConfirmationCode(state.tempEmail, awsConfig);
        setAuthFeedback("A new 6-digit confirmation code was dispatched by AWS Cognito to " + state.tempEmail, "success");
      } catch (err) {
        console.error("[Cognito] Resend error:", err);
        setAuthFeedback(err.message || "Unable to resend code.");
      }
    });

    // --- NORMAL SIGN IN (REAL AWS COGNITO) ---
    document.getElementById("form-login")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthFeedback("");
      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;

      const btn = document.getElementById("login-submit-btn");
      btn.disabled = true;
      btn.textContent = "Signing In...";

      try {
        if (!getAuthModule() || !awsConfig.userPoolId) {
          throw new Error("AWS Cognito is not configured.");
        }
        console.log("[Cognito] Authenticating user:", email);
        const authResult = await getAuthModule().signIn(email, password, awsConfig);
        console.log("[Cognito] Authentication successful!");
        state.user = authResult.user;
        state.cognitoSession = authResult;
        state.mode = "authenticated";

        if (awsConfig.identityPoolId && !awsConfig.identityPoolId.includes("00000000")) {
          try {
            state.identityCredentials = await getAuthModule().getCredentialsFromIdentityPool(
              authResult.idToken,
              awsConfig
            );
            await syncProfileFromDynamoDB();
          } catch (dErr) {
            console.warn("DynamoDB sync skipped:", dErr);
          }
        }

        updateNavbarUI();
        closeAllModals();
      } catch (err) {
        console.error("[Cognito] Sign in error:", err);
        setAuthFeedback(err.message || "Invalid email or password.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Log In";
      }
    });

    // --- FORGOT PASSWORD (REAL AWS COGNITO) ---
    document.getElementById("form-forgot-password")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthFeedback("");
      const email = document.getElementById("forgot-email").value.trim();
      const code = document.getElementById("forgot-code")?.value.trim();
      const newPass = document.getElementById("forgot-new-password")?.value;

      try {
        if (!getAuthModule() || !awsConfig.userPoolId) {
          throw new Error("AWS Cognito is not configured.");
        }

        if (!code) {
          // Request reset code
          console.log("[Cognito] Forgot password reset requested for:", email);
          await getAuthModule().forgotPassword(email, awsConfig);
          setAuthFeedback("Verification code sent to your email. Enter code and new password below.", "success");
          document.getElementById("forgot-reset-fields").style.display = "block";
        } else {
          // Confirm new password
          console.log("[Cognito] Confirming password reset with code for:", email);
          await getAuthModule().confirmPassword(email, code, newPass, awsConfig);
          setAuthFeedback("Password reset successfully! Please sign in with your new password.", "success");
          setTimeout(() => showModalTab("tab-login-form"), 1500);
        }
      } catch (err) {
        console.error("[Cognito] Password reset error:", err);
        setAuthFeedback(err.message || "Failed to reset password.");
      }
    });

    // --- MEDICAL PROFILE FORM SUBMISSION ---
    document.getElementById("form-medical-profile")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const consentBox = document.getElementById("med-consent-checkbox");
      const consentErr = document.getElementById("med-consent-error");

      if (!consentBox.checked) {
        consentErr.style.display = "block";
        consentBox.focus();
        return;
      }
      consentErr.style.display = "none";

      const saveBtn = document.getElementById("save-profile-btn");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving to DynamoDB...";

      const selectedGender = document.getElementById("med-gender").value;
      const profileData = {
        fullName: document.getElementById("med-fullname").value.trim(),
        age: Number(document.getElementById("med-age").value) || null,
        weight: Number(document.getElementById("med-weight").value) || null,
        gender: selectedGender,
        pregnancyStatus: selectedGender === "Female" ? document.getElementById("med-pregnancy").value : "None",
        bloodGroup: getSelectedChips("group-blood")[0] || "Don't know",
        allergies: getSelectedChips("group-allergies"),
        allergiesOther: document.getElementById("med-allergies-other").value.trim(),
        medicines: getSelectedChips("group-medicines"),
        medicinesOther: document.getElementById("med-medicines-other").value.trim(),
        conditions: getSelectedChips("group-conditions"),
        conditionsOther: document.getElementById("med-conditions-other").value.trim(),
        pastSurgeries: getSelectedChips("group-surgeries"),
        pastSurgeriesOther: document.getElementById("med-surgeries-other") ? document.getElementById("med-surgeries-other").value.trim() : "",
        implants: getSelectedChips("group-implants"),
        implantsOther: document.getElementById("med-implants-other").value.trim(),
        emergencyContactName: document.getElementById("med-contact-name").value.trim(),
        emergencyContactPhone: document.getElementById("med-contact-phone").value.trim(),
        emergencyContactRelation: document.getElementById("med-contact-relation").value.trim(),
        consentGranted: true,
        consentTimestamp: new Date().toISOString()
      };

      try {
        await saveProfileToDynamoDB(profileData);
        closeAllModals();
        renderProfileView();
        openModal("modal-profile-view");
      } catch (err) {
        alert("Error saving profile to DynamoDB: " + err.message);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save & Continue";
      }
    });

    // "I'll do it later" button
    document.getElementById("btn-skip-profile")?.addEventListener("click", () => {
      state.isProfileFormSkipped = true;
      closeAllModals();
      updateNavbarUI();
    });

    // Profile Actions (Edit, Log Out, Delete)
    document.getElementById("btn-edit-profile")?.addEventListener("click", () => {
      closeAllModals();
      // Populate fields from current profile
      if (state.profile) {
        document.getElementById("med-fullname").value = state.profile.fullName || "";
        document.getElementById("med-age").value = state.profile.age || "";
        document.getElementById("med-weight").value = state.profile.weight || "";
        document.getElementById("med-gender").value = state.profile.gender || "Prefer not to say";
        document.getElementById("med-pregnancy").value =
          state.profile.gender === "Female" ? (state.profile.pregnancyStatus || "None") : "None";
        syncPregnancyFieldVisibility();
        setSelectedChips("group-blood", [state.profile.bloodGroup]);
        setSelectedChips("group-allergies", state.profile.allergies || []);
        document.getElementById("med-allergies-other").value = state.profile.allergiesOther || "";
        setSelectedChips("group-medicines", state.profile.medicines || []);
        document.getElementById("med-medicines-other").value = state.profile.medicinesOther || "";
        setSelectedChips("group-conditions", state.profile.conditions || []);
        document.getElementById("med-conditions-other").value = state.profile.conditionsOther || "";
        setSelectedChips("group-surgeries", Array.isArray(state.profile.pastSurgeries) ? state.profile.pastSurgeries.map(s => typeof s === "object" ? s.illness : s) : []);
        if (document.getElementById("med-surgeries-other")) {
          document.getElementById("med-surgeries-other").value = state.profile.pastSurgeriesOther || "";
        }
        setSelectedChips("group-implants", state.profile.implants || []);
        document.getElementById("med-implants-other").value = state.profile.implantsOther || "";
        document.getElementById("med-contact-name").value = state.profile.emergencyContactName || "";
        document.getElementById("med-contact-phone").value = state.profile.emergencyContactPhone || "";
        document.getElementById("med-contact-relation").value = state.profile.emergencyContactRelation || "";
      }
      openModal("modal-profile-form");
    });

    document.getElementById("btn-logout-profile")?.addEventListener("click", () => {
      if (state.mode === "authenticated" && getAuthModule()) {
        getAuthModule().signOut(awsConfig);
      }
      state.mode = "logged_out";
      state.user = null;
      state.cognitoSession = null;
      state.identityCredentials = null;
      state.profile = null;
      state.guestData = null;
      sessionStorage.clear();
      localStorage.removeItem(STORAGE_KEYS.LOCAL_PROFILE);
      closeAllModals();
      updateNavbarUI();
    });

    document.getElementById("btn-delete-data")?.addEventListener("click", async () => {
      if (!confirm("Are you sure you want to delete your medical profile and withdraw opt-in consent? All your emergency data will be permanently deleted from Amazon DynamoDB.")) {
        return;
      }
      await deleteProfileFromDynamoDB();
      if (state.mode === "authenticated" && getAuthModule()) {
        getAuthModule().signOut(awsConfig);
      }
      state.mode = "logged_out";
      sessionStorage.clear();
      closeAllModals();
      updateNavbarUI();
      alert("Your medical profile data has been deleted from DynamoDB.");
    });
  }

  // Expose API
  global.MediRouteAuth = {
    init,
    getState: () => state,
    showEmergencyPreArrivalSummary
  };

  document.addEventListener("DOMContentLoaded", init);
})(typeof window !== "undefined" ? window : global);
