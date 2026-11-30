/*
 * MediRoute Ambulance Fleet Controller (ambulance.html)
 */
(function () {
  "use strict";

  const SEED_AMBULANCES = [
    {
      ambulanceId: "A01",
      unitCode: "MR-DEMO-0001",
      operator: "H01 Sanjeevani ALS Unit (Critical Care)",
      phone: "+91 20 5550 0101",
      status: "AVAILABLE",
      type: "ALS",
      lat: 18.5230,
      lon: 73.8520,
      location: "Near Pune Station"
    },
    {
      ambulanceId: "A02",
      unitCode: "MR-DEMO-0002",
      operator: "H02 Heartline BLS Van (Emergency)",
      phone: "+91 20 5550 0102",
      status: "AVAILABLE",
      type: "BLS",
      lat: 18.5167,
      lon: 73.8420,
      location: "Deccan Gymkhana"
    },
    {
      ambulanceId: "A03",
      unitCode: "MR-DEMO-0003",
      operator: "H03 Lifebridge ALS Unit (Trauma)",
      phone: "+91 20 5550 0103",
      status: "AVAILABLE",
      type: "ALS",
      lat: 18.5510,
      lon: 73.8800,
      location: "Yerwada"
    },
    {
      ambulanceId: "A04",
      unitCode: "MR-DEMO-0004",
      operator: "H04 Greenfield Basic Emergency Van",
      phone: "+91 20 5550 0104",
      status: "AVAILABLE",
      type: "BLS",
      lat: 18.5100,
      lon: 73.8100,
      location: "Kothrud"
    },
    {
      ambulanceId: "A06",
      unitCode: "MR-DEMO-0006",
      operator: "H06 Riverside Emergency BLS",
      phone: "+91 20 5550 0106",
      status: "AVAILABLE",
      type: "BLS",
      lat: 18.5150,
      lon: 73.8750,
      location: "Camp"
    },
    {
      ambulanceId: "A09",
      unitCode: "MR-DEMO-0009",
      operator: "H09 Careway Critical Response ALS",
      phone: "+91 20 5550 0109",
      status: "AVAILABLE",
      type: "ALS",
      lat: 18.5570,
      lon: 73.7900,
      location: "Baner"
    },
    {
      ambulanceId: "A11",
      unitCode: "MR-DEMO-0011",
      operator: "SafeWay Ambulance Services (Private ALS)",
      phone: "+91 98220 90011",
      status: "AVAILABLE",
      type: "ALS",
      lat: 18.5290,
      lon: 73.8740,
      location: "Koregaon Park"
    },
    {
      ambulanceId: "A12",
      unitCode: "MR-DEMO-0012",
      operator: "CityCare Transport (Private Basic)",
      phone: "+91 98220 90012",
      status: "AVAILABLE",
      type: "BLS",
      lat: 18.5030,
      lon: 73.8560,
      location: "Swargate"
    },
    {
      ambulanceId: "A17",
      unitCode: "MR-DEMO-0017",
      operator: "H06 Riverside ALS Fleet",
      phone: "+91 20 5550 0106",
      status: "AVAILABLE",
      type: "ALS",
      lat: 18.5185,
      lon: 73.8905,
      location: "Camp East"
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
