/*
 * MediRoute Patient Page Controller (index.html)
 */
(function () {
  "use strict";

  const DEFAULT_COORDS = { lat: 18.5204, lon: 73.8567, label: "Pune Station (default)" };

  const state = {
    lat: DEFAULT_COORDS.lat,
    lon: DEFAULT_COORDS.lon,
    locationLabel: DEFAULT_COORDS.label,
    condition: "heart",
    searchQuery: "",
    activeSlide: 0,
    sliderTimer: null,
    pollTimer: null,
    activeRequestId: null,
    lastHospitals: []
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function scrollToElement(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }

  /* --------------------------------------------------------------------------
     1. Preloader (~1.5s, tap to skip)
     -------------------------------------------------------------------------- */
  function initPreloader() {
    const preloader = document.getElementById("preloader");
    if (!preloader) return;

    function dismiss() {
      preloader.classList.add("is-hidden");
      preloader.setAttribute("aria-hidden", "true");
    }

    if (prefersReducedMotion()) {
      dismiss();
      return;
    }

    const timer = setTimeout(dismiss, 1450);
    preloader.addEventListener("click", function () {
      clearTimeout(timer);
      dismiss();
    });
    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        clearTimeout(timer);
        dismiss();
        document.removeEventListener("keydown", onKey);
      }
    });
  }

  /* --------------------------------------------------------------------------
     2. Sticky Header, Mobile Menu, Search & Scroll-to-top
     -------------------------------------------------------------------------- */
  function initNavigationAndScroll() {
    const header = document.getElementById("site-header");
    const scrollTopBtn = document.getElementById("scroll-top-btn");
    const mobileBtn = document.getElementById("mobile-menu-btn");
    const mobileDrawer = document.getElementById("mobile-nav-drawer");
    const searchToggle = document.getElementById("search-toggle-btn");
    const searchBar = document.getElementById("header-search-bar");
    const searchForm = document.getElementById("header-search-form");
    const searchInput = document.getElementById("header-search-input");

    function updateScrollUI() {
      const y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle("is-scrolled", y > 10);
      if (scrollTopBtn) scrollTopBtn.classList.toggle("is-visible", y > 320);
    }

    window.addEventListener("scroll", updateScrollUI, { passive: true });
    updateScrollUI();

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      });
    }

    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", function () {
        const isOpen = mobileDrawer.classList.toggle("is-open");
        mobileBtn.setAttribute("aria-expanded", String(isOpen));
      });
      mobileDrawer.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          mobileDrawer.classList.remove("is-open");
          mobileBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    if (searchToggle && searchBar && searchInput) {
      searchToggle.addEventListener("click", function () {
        const isOpen = searchBar.classList.toggle("is-open");
        searchToggle.setAttribute("aria-expanded", String(isOpen));
        if (isOpen) searchInput.focus();
      });
    }

    if (searchForm && searchInput) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const q = searchInput.value.trim().toLowerCase();
        state.searchQuery = q;
        if (q.includes("heart") || q.includes("cardiac") || q.includes("chest")) {
          selectCondition("heart");
        } else if (q.includes("accident") || q.includes("trauma") || q.includes("surgery") || q.includes("fracture")) {
          selectCondition("trauma");
        } else if (q.length > 0) {
          fetchAndRenderHospitals();
        }
        scrollToElement(document.getElementById("finder"));
      });
    }
  }

  /* --------------------------------------------------------------------------
     3. Instant Emergency Finder & Hero Actions
     -------------------------------------------------------------------------- */
  function initHeroSlider() {
    const container = document.getElementById("hero-slides");
    const slides = Array.from(document.querySelectorAll(".hero-slide"));
    const bgImages = Array.from(document.querySelectorAll("[data-slide-bg]"));
    const dots = Array.from(document.querySelectorAll(".slider-dot"));
    const counter = document.getElementById("slider-counter");
    const prevBtn = document.getElementById("slider-prev");
    const nextBtn = document.getElementById("slider-next");

    if (container && slides.length > 1) {
      function goToSlide(index) {
        const total = slides.length;
        state.activeSlide = ((index % total) + total) % total;

        slides.forEach(function (slide, idx) {
          const active = idx === state.activeSlide;
          slide.classList.toggle("is-active", active);
          slide.setAttribute("aria-hidden", String(!active));
        });

        bgImages.forEach(function (img, idx) {
          img.classList.toggle("is-active", idx === state.activeSlide);
        });

        dots.forEach(function (dot, idx) {
          const active = idx === state.activeSlide;
          dot.classList.toggle("is-active", active);
          dot.setAttribute("aria-selected", String(active));
        });

        if (counter) {
          counter.textContent = (state.activeSlide + 1) + " / " + total;
        }
      }

      function restartAutoAdvance() {
        if (state.sliderTimer) clearInterval(state.sliderTimer);
        if (prefersReducedMotion()) return;
        state.sliderTimer = setInterval(function () {
          goToSlide(state.activeSlide + 1);
        }, 5000);
      }

      if (prevBtn) {
        prevBtn.addEventListener("click", function () {
          goToSlide(state.activeSlide - 1);
          restartAutoAdvance();
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener("click", function () {
          goToSlide(state.activeSlide + 1);
          restartAutoAdvance();
        });
      }

      dots.forEach(function (dot) {
        dot.addEventListener("click", function () {
          const idx = Number(dot.getAttribute("data-slide-target")) || 0;
          goToSlide(idx);
          restartAutoAdvance();
        });
      });

      goToSlide(0);
      restartAutoAdvance();
    }

    // Instant Emergency Finder widget in hero
    const PUNE_AREAS = {
      "pune": { lat: 18.5204, lon: 73.8567, label: "Pune Central" },
      "deccan": { lat: 18.5158, lon: 73.8414, label: "Deccan Gymkhana, Pune" },
      "erandwane": { lat: 18.5021, lon: 73.8331, label: "Erandwane, Pune" },
      "sassoon": { lat: 18.5335, lon: 73.8768, label: "Sassoon Road, Pune" },
      "bund garden": { lat: 18.5308, lon: 73.8780, label: "Bund Garden, Pune" },
      "kothrud": { lat: 18.5074, lon: 73.8077, label: "Kothrud, Pune" },
      "shivajinagar": { lat: 18.5308, lon: 73.8475, label: "Shivajinagar, Pune" },
      "camp": { lat: 18.5146, lon: 73.8794, label: "Camp, Pune" },
      "koregaon": { lat: 18.5362, lon: 73.8939, label: "Koregaon Park, Pune" },
      "baner": { lat: 18.5590, lon: 73.7868, label: "Baner, Pune" },
      "hadapsar": { lat: 18.5089, lon: 73.9259, label: "Hadapsar, Pune" },
      "yerwada": { lat: 18.5530, lon: 73.8870, label: "Yerwada, Pune" },
      "aundh": { lat: 18.5590, lon: 73.8077, label: "Aundh, Pune" }
    };

    const instantForm = document.getElementById("instant-finder-form");
    const instantSelect = document.getElementById("instant-condition");
    const instantLocation = document.getElementById("instant-location");
    const instantGpsBtn = document.getElementById("instant-gps-btn");
    const gpsText = document.getElementById("gps-status-text");

    if (instantGpsBtn) {
      instantGpsBtn.addEventListener("click", function () {
        const mainGpsBtn = document.getElementById("use-gps-btn");
        if (instantLocation) instantLocation.value = "Detecting live GPS...";
        if (mainGpsBtn) mainGpsBtn.click();
      });
    }

    if (instantForm && instantSelect) {
      instantForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.searchQuery = "";
        if (instantLocation) {
          const rawLoc = instantLocation.value.trim().toLowerCase();
          if (rawLoc && !rawLoc.includes("gps")) {
            const matchedKey = Object.keys(PUNE_AREAS).find(function (k) {
              return rawLoc.includes(k);
            });
            if (matchedKey) {
              state.lat = PUNE_AREAS[matchedKey].lat;
              state.lon = PUNE_AREAS[matchedKey].lon;
              state.locationLabel = PUNE_AREAS[matchedKey].label;
            } else {
              state.lat = DEFAULT_COORDS.lat;
              state.lon = DEFAULT_COORDS.lon;
              state.locationLabel = instantLocation.value.trim() + " (Pune area)";
            }
            if (gpsText && gpsText.querySelector("span")) {
              gpsText.querySelector("span").textContent = "Location: " + state.locationLabel;
            }
          }
        }
        selectCondition(instantSelect.value || "heart");
        scrollToElement(document.getElementById("finder"));
      });
    }

    // Hero feature card quick actions
    document.querySelectorAll("[data-scroll-target]").forEach(function (card) {
      card.addEventListener("click", function () {
        const targetId = card.getAttribute("data-scroll-target");
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl) {
          scrollToElement(targetEl);
        }
        if (card.getAttribute("data-focus-gps") === "true") {
          const locInput = document.getElementById("instant-location");
          if (locInput) locInput.focus();
        }
      });
    });

    // Capability arrow buttons
    document.querySelectorAll("[data-jump-condition]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const cond = btn.getAttribute("data-jump-condition") || "other";
        state.searchQuery = "";
        selectCondition(cond);
        scrollToElement(document.getElementById("finder"));
      });
    });
  }

  /* --------------------------------------------------------------------------
     5. How It Works Animated Tabs (Beds, Doctors, Machines)
     -------------------------------------------------------------------------- */
  function initHowItWorksTabs() {
    const tablist = document.getElementById("how-tablist");
    if (!tablist) return;
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = tabs.map(function (t) {
      return document.getElementById(t.getAttribute("aria-controls"));
    });

    function activateTab(index, moveFocus) {
      const idx = ((index % tabs.length) + tabs.length) % tabs.length;
      tablist.style.setProperty("--tab-index", String(idx));

      tabs.forEach(function (tab, i) {
        const selected = i === idx;
        tab.setAttribute("aria-selected", String(selected));
        tab.setAttribute("tabindex", selected ? "0" : "-1");
        if (selected && moveFocus) tab.focus();
      });

      panels.forEach(function (panel, i) {
        if (!panel) return;
        const active = i === idx;
        panel.hidden = !active;
        panel.classList.toggle("is-active", active);
      });
    }

    tabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        activateTab(idx, false);
      });

      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          activateTab(idx + 1, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          activateTab(idx - 1, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          activateTab(0, true);
        } else if (e.key === "End") {
          e.preventDefault();
          activateTab(tabs.length - 1, true);
        }
      });
    });

    activateTab(0, false);
  }

  /* --------------------------------------------------------------------------
     6. Scroll Reveal & About Counters (IntersectionObserver)
     -------------------------------------------------------------------------- */
  function initScrollRevealAndCounters() {
    const reveals = document.querySelectorAll(".reveal");
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
    } else {
      const revealObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });

      reveals.forEach(function (el) { revealObserver.observe(el); });
    }

    const countersWrap = document.getElementById("about-counters");
    if (!countersWrap) return;
    const counters = countersWrap.querySelectorAll("[data-count-target]");

    function animateCounters() {
      counters.forEach(function (el) {
        const target = Number(el.getAttribute("data-count-target")) || 0;
        if (prefersReducedMotion()) {
          el.textContent = String(target);
          return;
        }
        const duration = 800;
        const start = performance.now();
        function step(now) {
          const progress = Math.min(1, (now - start) / duration);
          el.textContent = String(Math.round(progress * target));
          if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      animateCounters();
    } else {
      const counterObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCounters();
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.3 });
      counterObserver.observe(countersWrap);
    }
  }

  /* --------------------------------------------------------------------------
     7. Emergency Finder (GPS, Hospitals, Confirm & 5s Polling)
     -------------------------------------------------------------------------- */
  function formatMinutesAgo(isoString) {
    if (!isoString) return { label: "update time unknown", stale: true };
    const diffMs = Date.now() - new Date(isoString).getTime();
    const mins = Math.max(0, Math.round(diffMs / 60000));
    const label = mins === 0 ? "updated just now" : "updated " + mins + " min ago";
    return { label: label, stale: mins > 10 };
  }

  function renderFeedback(type, message) {
    const feedback = document.getElementById("finder-feedback");
    if (!feedback) return;
    if (!message) {
      feedback.innerHTML = "";
      return;
    }
    const cls = type === "error" ? "alert-error" : type === "warning" ? "alert-warning" : "alert-success";
    feedback.innerHTML = '<div class="alert-banner ' + cls + '" role="alert">' + escapeHtml(message) + "</div>";
  }

  function renderFallback108Card() {
    return (
      '<div class="alert-banner alert-error" role="alert" style="grid-column: 1 / -1;">' +
        '<p style="margin-bottom: 0.65rem;"><strong>No nearby hospital currently meets all criteria for this condition.</strong> Call emergency services immediately for dispatcher-assisted routing.</p>' +
        '<div style="display:flex; flex-wrap:wrap; gap:0.65rem;">' +
          '<a href="tel:108" class="btn btn-emergency-solid">Call 108 Ambulance</a>' +
          '<a href="tel:112" class="btn btn-emergency-outline">Call 112 Helpline</a>' +
        "</div>" +
      "</div>"
    );
  }

  function renderHospitals(hospitals) {
    const container = document.getElementById("hospital-results");
    if (!container) return;

    let list = Array.isArray(hospitals) ? hospitals.slice() : [];
    if (state.searchQuery) {
      const matched = list.filter(function (h) {
        return String(h.name || "").toLowerCase().includes(state.searchQuery);
      });
      if (matched.length > 0) list = matched;
    }

    if (list.length === 0) {
      container.innerHTML = renderFallback108Card();
      return;
    }

    const eligibleList = list.filter(function (h) { return Boolean(h.eligible); });
    const ineligibleList = list.filter(function (h) { return !h.eligible; });
    const ordered = eligibleList.concat(ineligibleList);

    let html = "";
    if (eligibleList.length === 0) {
      html += renderFallback108Card();
    }

    let eligibleRank = 0;
    ordered.forEach(function (h) {
      const isEligible = Boolean(h.eligible);
      if (isEligible) eligibleRank += 1;
      const isRecommended = isEligible && eligibleRank === 1;
      const freshness = formatMinutesAgo(h.lastUpdated);
      const cardClass = [
        "hospital-card",
        isRecommended ? "is-recommended" : "",
        !isEligible ? "is-ineligible" : ""
      ].filter(Boolean).join(" ");

      const reasonsHtml = !isEligible && Array.isArray(h.reasons) && h.reasons.length > 0
        ? '<ul class="reason-list">' + h.reasons.map(function (r) {
            return "<li>" + escapeHtml(r) + "</li>";
          }).join("") + "</ul>"
        : "";

      html +=
        '<article class="' + cardClass + '">' +
          '<div>' +
            '<div class="badge-row">' +
              (isRecommended ? '<span class="badge badge-primary">Recommended #1</span>' : "") +
              (isEligible
                ? '<span class="badge badge-ready">Eligible Now</span>'
                : '<span class="badge badge-danger">Not Eligible</span>') +
              (freshness.stale
                ? '<span class="badge badge-warning">Stale (&gt;10 min): ' + escapeHtml(freshness.label) + "</span>"
                : '<span class="badge badge-primary">' + escapeHtml(freshness.label) + "</span>") +
            "</div>" +
            '<h3>' + escapeHtml(h.name) + "</h3>" +
            '<div class="hospital-meta">' +
              '<div class="hospital-meta-item"><span>Distance</span><strong>' + escapeHtml(h.km) + " km</strong></div>" +
              '<div class="hospital-meta-item"><span>Travel ETA</span><strong>' + escapeHtml(h.etaMin) + " min</strong></div>" +
              '<div class="hospital-meta-item"><span>Matching Beds</span><strong>' + escapeHtml(h.bedsFree) + " free</strong></div>" +
              '<div class="hospital-meta-item"><span>Doctor on Duty</span><strong>' + escapeHtml(h.doctorOnDuty) + "</strong></div>" +
            "</div>" +
            reasonsHtml +
          "</div>" +
          '<div class="hospital-card-actions">' +
            '<a class="btn btn-secondary-outline" href="tel:' + escapeHtml(h.phone) + '">Call Hospital</a>' +
            (isEligible
              ? '<button type="button" class="btn btn-primary confirm-hospital-btn" data-hospital-id="' + escapeHtml(h.hospitalId) + '">Confirm &amp; Alert</button>'
              : '<button type="button" class="btn btn-secondary-outline" disabled aria-disabled="true">Unavailable for Condition</button>') +
          "</div>" +
        "</article>";
    });

    container.innerHTML = html;

    container.querySelectorAll(".confirm-hospital-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const hospitalId = btn.getAttribute("data-hospital-id");
        confirmAndAlertHospital(hospitalId, btn);
      });
    });
  }

  async function fetchAndRenderHospitals() {
    const container = document.getElementById("hospital-results");
    if (!container || !window.MediRouteApi) return;

    renderFeedback("", "");
    container.innerHTML = '<p style="font-weight:700;">Checking live hospital beds and specialist availability...</p>';

    try {
      const data = await window.MediRouteApi.getHospitals(state.lat, state.lon, state.condition);
      state.lastHospitals = data && Array.isArray(data.hospitals) ? data.hospitals : [];
      renderHospitals(state.lastHospitals);
    } catch (err) {
      container.innerHTML = renderFallback108Card();
      renderFeedback("error", err && err.message ? err.message : "Could not load hospitals right now.");
    }
  }

  function renderTrackingStatus(requestId, statusData) {
    const box = document.getElementById("emergency-tracking");
    if (!box) return;

    const isReady = statusData.status === "READY";
    const amb = statusData.ambulance;
    const ambHtml = amb
      ? '<p><strong>Assigned Ambulance:</strong> ' + escapeHtml(amb.operator) +
        ' — ETA <strong>' + escapeHtml(amb.etaMin) + ' min</strong> ' +
        '(<a href="tel:' + escapeHtml(amb.phone) + '">' + escapeHtml(amb.phone) + "</a>)</p>"
      : '<p><strong>Ambulance:</strong> No unit currently free in simulation — please call <a href="tel:108">108</a> / <a href="tel:112">112</a> or travel directly.</p>';

    box.innerHTML =
      '<div class="tracking-card ' + (isReady ? "is-ready" : "") + '">' +
        '<div class="tracking-header">' +
          '<div>' +
            '<span class="badge ' + (isReady ? "badge-ready" : "badge-primary") + '">' +
              (isReady ? "Hospital is ready" : "Alert Sent — Polling every 5s") +
            "</span>" +
            '<h3 style="margin-top:0.5rem;">' + escapeHtml(statusData.hospitalName || "Selected Hospital") + "</h3>" +
          "</div>" +
          '<strong>Request ' + escapeHtml(requestId) + "</strong>" +
        "</div>" +
        ambHtml +
        '<p style="margin-bottom:0;">' +
          (isReady
            ? "The emergency team has acknowledged your pre-arrival alert and is prepared for admission."
            : "Waiting for hospital staff acknowledgement in the Hospital Portal...") +
        "</p>" +
      "</div>";
  }

  function startEmergencyPolling(requestId, initialStatus) {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    state.activeRequestId = requestId;
    renderTrackingStatus(requestId, initialStatus);

    if (initialStatus.status === "READY") return;

    state.pollTimer = setInterval(async function () {
      if (!state.activeRequestId) return;
      try {
        const latest = await window.MediRouteApi.getEmergency(state.activeRequestId);
        renderTrackingStatus(state.activeRequestId, latest);
        if (latest && latest.status === "READY") {
          clearInterval(state.pollTimer);
          state.pollTimer = null;
        }
      } catch (err) {
        renderFeedback("warning", (err && err.message) || "Status refresh delayed. Retrying...");
      }
    }, 5000);
  }

  async function confirmAndAlertHospital(hospitalId, buttonEl) {
    if (!hospitalId || !window.MediRouteApi) return;
    const chosenHosp = state.lastHospitals.find(function (h) { return h.hospitalId === hospitalId; }) || { name: hospitalId };

    const proceedWithAlert = async function () {
      renderFeedback("", "");
      if (buttonEl) {
        buttonEl.disabled = true;
        buttonEl.textContent = "Alerting...";
      }

      try {
        const created = await window.MediRouteApi.createEmergency({
          condition: state.condition,
          lat: state.lat,
          lon: state.lon,
          hospitalId: hospitalId
        });

        const initialData = {
          status: created.status || "ALERTED",
          hospitalName: chosenHosp ? chosenHosp.name : hospitalId,
          ambulance: created.ambulance || null
        };
        startEmergencyPolling(created.requestId, initialData);
        scrollToElement(document.getElementById("emergency-tracking"));
      } catch (err) {
        renderFeedback("error", err && err.message ? err.message : "Failed to alert the hospital. Please call 108 / 112.");
      } finally {
        if (buttonEl) {
          buttonEl.disabled = false;
          buttonEl.textContent = "Confirm & Alert";
        }
      }
    };

    if (window.MediRouteAuth && typeof window.MediRouteAuth.showEmergencyPreArrivalSummary === "function") {
      window.MediRouteAuth.showEmergencyPreArrivalSummary(chosenHosp, proceedWithAlert);
    } else {
      proceedWithAlert();
    }
  }

  function selectCondition(cond) {
    state.condition = cond;
    document.querySelectorAll(".condition-btn").forEach(function (btn) {
      const match = btn.getAttribute("data-condition") === cond;
      btn.classList.toggle("is-selected", match);
      btn.setAttribute("aria-pressed", String(match));
    });
    const instantSelect = document.getElementById("instant-condition");
    if (instantSelect) instantSelect.value = cond;
    fetchAndRenderHospitals();
  }

  function initFinder() {
    const gpsBtn = document.getElementById("use-gps-btn");
    const gpsText = document.getElementById("gps-status-text");

    document.querySelectorAll(".condition-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.searchQuery = "";
        selectCondition(btn.getAttribute("data-condition") || "other");
      });
    });

    if (gpsBtn && gpsText) {
      gpsBtn.addEventListener("click", function () {
        if (!navigator.geolocation) {
          gpsText.querySelector("span").textContent = "GPS not supported in this browser — using Pune Central";
          return;
        }
        gpsBtn.disabled = true;
        gpsBtn.textContent = "Locating...";
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            state.lat = Number(pos.coords.latitude.toFixed(5));
            state.lon = Number(pos.coords.longitude.toFixed(5));
            state.locationLabel = "GPS (" + state.lat + ", " + state.lon + ")";
            gpsText.querySelector("span").textContent = "Location: " + state.locationLabel;
            const instantLoc = document.getElementById("instant-location");
            if (instantLoc) instantLoc.value = state.locationLabel;
            gpsBtn.disabled = false;
            gpsBtn.textContent = "Refresh GPS";
            fetchAndRenderHospitals();
          },
          function () {
            gpsText.querySelector("span").textContent = "Location permission denied — using Pune Central (default)";
            const instantLoc = document.getElementById("instant-location");
            if (instantLoc && instantLoc.value.includes("Detecting")) {
              instantLoc.value = "Pune Central";
            }
            gpsBtn.disabled = false;
            gpsBtn.textContent = "Use My GPS Location";
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    selectCondition("heart");
  }

  document.addEventListener("DOMContentLoaded", function () {
    initPreloader();
    initNavigationAndScroll();
    initHeroSlider();
    initHowItWorksTabs();
    initScrollRevealAndCounters();
    initFinder();
  });
})();
