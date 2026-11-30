/*
 * MediRoute Hospital Portal Controller (hospital.html)
 */
(function () {
  "use strict";

  const SEED_HOSPITALS = [
    {
      hospitalId: "H01",
      name: "Sanjeevani Multispeciality Hospital (Shivajinagar)",
      beds: { icu: 4, trauma: 3, general: 35 },
      doctors: { cardiologist: true, surgeon: false, physician: true }
    },
    {
      hospitalId: "H02",
      name: "Heartline Cardiac Centre (Deccan)",
      beds: { icu: 2, trauma: 0, general: 14 },
      doctors: { cardiologist: true, surgeon: true, physician: true }
    },
    {
      hospitalId: "H03",
      name: "Lifebridge Trauma Centre (Yerwada)",
      beds: { icu: 3, trauma: 6, general: 10 },
      doctors: { cardiologist: false, surgeon: true, physician: true }
    },
    {
      hospitalId: "H05",
      name: "Apex Neuro & Multispeciality (Aundh)",
      beds: { icu: 5, trauma: 2, general: 18 },
      doctors: { cardiologist: false, surgeon: true, physician: true }
    },
    {
      hospitalId: "H06",
      name: "Riverside Cardiac Institute (Camp)",
      beds: { icu: 1, trauma: 0, general: 9 },
      doctors: { cardiologist: true, surgeon: false, physician: true }
    },
    {
      hospitalId: "H07",
      name: "Metro Trauma & Ortho Centre (Hadapsar)",
      beds: { icu: 2, trauma: 7, general: 12 },
      doctors: { cardiologist: false, surgeon: true, physician: true }
    },
    {
      hospitalId: "H09",
      name: "Careway Multispeciality Hospital (Baner)",
      beds: { icu: 6, trauma: 4, general: 48 },
      doctors: { cardiologist: true, surgeon: true, physician: true }
    }
  ];

  const state = {
    selectedHospitalId: "H01",
    beds: { icu: 4, trauma: 3, general: 35 },
    doctors: { cardiologist: true, surgeon: false, physician: true },
    pollTimer: null
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showFeedback(type, message) {
    const box = document.getElementById("hospital-feedback");
    if (!box) return;
    if (!message) {
      box.innerHTML = "";
      return;
    }
    const cls = type === "error" ? "alert-error" : "alert-success";
    box.innerHTML = '<div class="alert-banner ' + cls + '" role="alert">' + escapeHtml(message) + "</div>";
  }

  function initSharedChrome() {
    const header = document.getElementById("site-header");
    const scrollTopBtn = document.getElementById("scroll-top-btn");
    const mobileBtn = document.getElementById("mobile-menu-btn");
    const mobileDrawer = document.getElementById("mobile-nav-drawer");

    window.addEventListener("scroll", function () {
      const y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle("is-scrolled", y > 10);
      if (scrollTopBtn) scrollTopBtn.classList.toggle("is-visible", y > 320);
    }, { passive: true });

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener("click", function () {
        const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      });
    }

    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", function () {
        const open = mobileDrawer.classList.toggle("is-open");
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
    }

    const dropdowns = Array.from(document.querySelectorAll(".nav-dropdown"));
    function closeAllDropdowns(except) {
      dropdowns.forEach(function (dd) {
        if (dd === except) return;
        dd.classList.remove("is-open");
        dd.dataset.clickPinned = "false";
        const trigger = dd.querySelector(':scope > .nav-link');
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });
    }
    dropdowns.forEach(function (dd) {
      const trigger = dd.querySelector(':scope > .nav-link');
      const menu = dd.querySelector(':scope > .nav-dropdown-menu');
      let closeTimer = null;
      dd.addEventListener("mouseenter", function () {
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
        closeAllDropdowns(dd);
        dd.classList.add("is-open");
        if (trigger) trigger.setAttribute("aria-expanded", "true");
      });
      dd.addEventListener("mouseleave", function () {
        if (dd.dataset.clickPinned === "true") return;
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = setTimeout(function () {
          dd.classList.remove("is-open");
          if (trigger) trigger.setAttribute("aria-expanded", "false");
        }, 220);
      });
      if (trigger) {
        trigger.setAttribute("aria-expanded", "false");
        trigger.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          const alreadyPinned = dd.classList.contains("is-open") && dd.dataset.clickPinned === "true";
          if (alreadyPinned) {
            closeAllDropdowns(null);
          } else {
            if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
            closeAllDropdowns(dd);
            dd.classList.add("is-open");
            dd.dataset.clickPinned = "true";
            trigger.setAttribute("aria-expanded", "true");
          }
        });
      }
      if (menu) {
        menu.querySelectorAll("a").forEach(function (item) {
          item.addEventListener("click", function () { closeAllDropdowns(null); });
        });
      }
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".nav-dropdown")) closeAllDropdowns(null);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeAllDropdowns(null);
    });
  }

  function getHospitalList() {
    if (typeof USE_MOCK !== "undefined" && USE_MOCK && window.MediRouteMock) {
      const snap = window.MediRouteMock.getSnapshot();
      if (snap && Array.isArray(snap.hospitals) && snap.hospitals.length > 0) {
        return snap.hospitals;
      }
    }
    return SEED_HOSPITALS;
  }

  function renderControls() {
    document.getElementById("bed-count-icu").textContent = String(state.beds.icu);
    document.getElementById("bed-count-trauma").textContent = String(state.beds.trauma);
    document.getElementById("bed-count-general").textContent = String(state.beds.general);

    document.querySelectorAll(".doctor-toggle").forEach(function (btn) {
      const docKey = btn.getAttribute("data-doctor");
      const active = Boolean(state.doctors[docKey]);
      btn.setAttribute("aria-pressed", String(active));
      const textEl = btn.querySelector(".doctor-toggle-text");
      if (textEl) textEl.textContent = active ? "On Duty" : "Off Duty";
    });
  }

  function loadSelectedHospital(hospitalId) {
    state.selectedHospitalId = hospitalId;
    const list = getHospitalList();
    const found = list.find(function (h) { return h.hospitalId === hospitalId; }) || list[0];
    if (found) {
      state.beds = {
        icu: Number(found.beds && found.beds.icu) || 0,
        trauma: Number(found.beds && found.beds.trauma) || 0,
        general: Number(found.beds && found.beds.general) || 0
      };
      state.doctors = {
        cardiologist: Boolean(found.doctors && found.doctors.cardiologist),
        surgeon: Boolean(found.doctors && found.doctors.surgeon),
        physician: Boolean(found.doctors && found.doctors.physician)
      };
    }
    renderControls();
    fetchIncomingPatients();
  }

  const CONDITION_LABELS = {
    heart: "Heart attack / chest pain",
    cardiac: "Heart attack / chest pain",
    stroke: "Stroke",
    neuro: "Stroke / Neurological",
    trauma: "Accident / road trauma",
    accident: "Accident / road trauma",
    breathing: "Breathing difficulty / asthma attack",
    bleeding: "Severe bleeding",
    pregnancy: "Pregnancy / delivery emergency",
    surgery: "Surgery required",
    not_sure: "General emergency (Not sure)",
    other: "General medical emergency",
    fracture: "Fracture",
    head_injury: "Head injury",
    burns: "Burns",
    poisoning: "Poisoning / overdose",
    bite: "Snake or animal bite",
    seizure: "Seizure / epilepsy",
    allergy: "Severe allergic reaction / anaphylaxis",
    choking: "Choking",
    diabetic: "Diabetic emergency (very high or low sugar)",
    kidney: "Kidney / dialysis emergency",
    pediatric: "Newborn / pediatric emergency",
    mental_health: "Mental health crisis",
    eye_injury: "Eye injury",
    ent: "ENT emergency"
  };

  function formatConditionLabel(cond) {
    const key = String(cond || "").toLowerCase();
    return CONDITION_LABELS[key] || "General medical emergency";
  }

  function renderIncoming(requests) {
    const listEl = document.getElementById("incoming-list");
    if (!listEl) return;

    if (!Array.isArray(requests) || requests.length === 0) {
      listEl.innerHTML = '<p style="margin:0; color: var(--color-text-muted);">No incoming emergency alerts for this hospital yet.</p>';
      return;
    }

    listEl.innerHTML = requests.map(function (req) {
      const isReady = req.status === "READY";
      return (
        '<div class="incoming-item">' +
          '<div>' +
            '<div class="badge-row">' +
              '<span class="badge ' + (isReady ? "badge-ready" : "badge-danger") + '">' + escapeHtml(req.status) + "</span>" +
              '<strong>' + escapeHtml(req.requestId) + "</strong>" +
            "</div>" +
            '<div>Condition: <strong>' + escapeHtml(formatConditionLabel(req.condition)) + "</strong> — ETA <strong>" + escapeHtml(req.etaMin) + " min</strong></div>" +
          "</div>" +
          (isReady
            ? '<button type="button" class="btn btn-secondary-outline" disabled aria-disabled="true">Ready Confirmed</button>'
            : '<button type="button" class="btn btn-primary ack-btn" data-req-id="' + escapeHtml(req.requestId) + '">Ready</button>') +
        "</div>"
      );
    }).join("");

    listEl.querySelectorAll(".ack-btn").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const reqId = btn.getAttribute("data-req-id");
        btn.disabled = true;
        btn.textContent = "Updating...";
        try {
          await window.MediRouteApi.ackEmergency(reqId);
          showFeedback("success", "Marked request " + reqId + " as READY.");
          fetchIncomingPatients();
        } catch (err) {
          showFeedback("error", (err && err.message) || "Unable to acknowledge request.");
          btn.disabled = false;
          btn.textContent = "Ready";
        }
      });
    });
  }

  async function fetchIncomingPatients() {
    if (!window.MediRouteApi) return;
    try {
      const data = await window.MediRouteApi.getHospitalIncoming(state.selectedHospitalId);
      const list = Array.isArray(data)
        ? data
        : (data && Array.isArray(data.requests) ? data.requests : []);
      renderIncoming(list);
    } catch (err) {
      showFeedback("error", (err && err.message) || "Failed to load incoming patients.");
    }
  }

  function initHospitalControls() {
    const select = document.getElementById("hospital-select");
    const saveBtn = document.getElementById("save-hospital-btn");
    const list = getHospitalList();

    if (select) {
      select.innerHTML = list.map(function (h) {
        return '<option value="' + escapeHtml(h.hospitalId) + '">' + escapeHtml(h.name) + "</option>";
      }).join("");
      select.value = state.selectedHospitalId;
      select.addEventListener("change", function () {
        showFeedback("", "");
        loadSelectedHospital(select.value);
      });
    }

    document.querySelectorAll(".stepper-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-bed");
        const delta = Number(btn.getAttribute("data-delta")) || 0;
        state.beds[key] = Math.max(0, (state.beds[key] || 0) + delta);
        renderControls();
      });
    });

    document.querySelectorAll(".doctor-toggle").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const docKey = btn.getAttribute("data-doctor");
        state.doctors[docKey] = !state.doctors[docKey];
        renderControls();
      });
    });

    if (saveBtn) {
      saveBtn.addEventListener("click", async function () {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
        showFeedback("", "");
        try {
          await window.MediRouteApi.updateHospitalStatus(state.selectedHospitalId, {
            beds: state.beds,
            doctors: state.doctors
          });
          showFeedback("success", "Hospital beds and duty specialist status saved.");
        } catch (err) {
          showFeedback("error", (err && err.message) || "Failed to save hospital status.");
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Hospital Status";
        }
      });
    }

    loadSelectedHospital(state.selectedHospitalId);
    state.pollTimer = setInterval(fetchIncomingPatients, 5000);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSharedChrome();
    initHospitalControls();
  });
})();
