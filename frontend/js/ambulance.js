/*
 * MediRoute Ambulance Fleet Controller (ambulance.html)
 */
(function () {
  "use strict";

  const SEED_AMBULANCES = [
    {
      ambulanceId: "AMB-01",
      unitCode: "NSW-ALS-01",
      operator: "NSW Metro Care Critical Care (ALS)",
      phone: "+61-2-9800-0901",
      status: "AVAILABLE",
      lat: -33.8750,
      lon: 151.2050
    },
    {
      ambulanceId: "AMB-02",
      unitCode: "NSW-BLS-02",
      operator: "RapidAid City Emergency Transport",
      phone: "+61-2-9800-0902",
      status: "AVAILABLE",
      lat: -33.8820,
      lon: 151.2150
    },
    {
      ambulanceId: "amb-1081",
      unitCode: "MH-12-EM-1081",
      operator: "Rohan Kulkarni",
      phone: "+91-98220-11081",
      status: "AVAILABLE",
      lat: 18.5180,
      lon: 73.8490
    },
    {
      ambulanceId: "amb-1082",
      unitCode: "MH-12-EM-1082",
      operator: "Priya Deshmukh",
      phone: "+91-98220-11082",
      status: "AVAILABLE",
      lat: 18.5085,
      lon: 73.8380
    },
    {
      ambulanceId: "amb-1083",
      unitCode: "MH-12-EM-1083",
      operator: "Vikram Joshi",
      phone: "+91-98220-11083",
      status: "BUSY",
      lat: 18.5290,
      lon: 73.8710
    }
  ];

  let ambulances = [];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showFeedback(type, message) {
    const box = document.getElementById("ambulance-feedback");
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
  }

  function loadInitialAmbulances() {
    if (typeof USE_MOCK !== "undefined" && USE_MOCK && window.MediRouteMock) {
      const snap = window.MediRouteMock.getSnapshot();
      if (snap && Array.isArray(snap.ambulances) && snap.ambulances.length > 0) {
        return snap.ambulances.map(function (a) { return Object.assign({}, a); });
      }
    }
    return SEED_AMBULANCES.map(function (a) { return Object.assign({}, a); });
  }

  function renderAmbulances() {
    const grid = document.getElementById("ambulance-grid");
    if (!grid) return;

    grid.innerHTML = ambulances.map(function (amb) {
      const isAvailable = amb.status === "AVAILABLE";
      return (
        '<article class="ambulance-card">' +
          '<div>' +
            '<div class="badge-row">' +
              '<span class="badge ' + (isAvailable ? "badge-ready" : "badge-danger") + '">' + escapeHtml(amb.status) + "</span>" +
              '<span class="badge badge-primary">' + escapeHtml(amb.unitCode) + "</span>" +
            "</div>" +
            '<h2>' + escapeHtml(amb.operator) + "</h2>" +
            '<p>Phone: <a href="tel:' + escapeHtml(amb.phone) + '">' + escapeHtml(amb.phone) + "</a></p>" +
            '<p style="font-size:0.9rem; color: var(--color-text-muted);">Position: ' +
              escapeHtml(amb.lat.toFixed(4)) + ", " + escapeHtml(amb.lon.toFixed(4)) +
            "</p>" +
          "</div>" +
          '<button type="button" class="btn ' + (isAvailable ? "btn-emergency-outline" : "btn-primary") + ' amb-toggle-btn" data-amb-id="' + escapeHtml(amb.ambulanceId) + '" aria-pressed="' + String(isAvailable) + '">' +
            (isAvailable ? "Set Status: BUSY" : "Set Status: AVAILABLE") +
          "</button>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll(".amb-toggle-btn").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const id = btn.getAttribute("data-amb-id");
        const amb = ambulances.find(function (a) { return a.ambulanceId === id; });
        if (!amb || !window.MediRouteApi) return;

        const nextStatus = amb.status === "AVAILABLE" ? "BUSY" : "AVAILABLE";
        btn.disabled = true;
        btn.textContent = "Updating...";
        showFeedback("", "");

        try {
          const updated = await window.MediRouteApi.updateAmbulanceStatus(id, {
            status: nextStatus,
            lat: amb.lat,
            lon: amb.lon
          });
          amb.status = (updated && updated.status) || nextStatus;
          showFeedback("success", amb.unitCode + " (" + amb.operator + ") is now " + amb.status + ".");
          renderAmbulances();
        } catch (err) {
          showFeedback("error", (err && err.message) || "Could not update ambulance status.");
          btn.disabled = false;
          renderAmbulances();
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSharedChrome();
    ambulances = loadInitialAmbulances();
    renderAmbulances();
  });
})();
