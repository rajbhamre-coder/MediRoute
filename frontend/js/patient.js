/*
 * MediRoute Patient Page Controller (index.html)
 */
(function () {
  "use strict";

  const DEFAULT_COORDS = { lat: 18.5204, lon: 73.8567 };

  const KNOWN_LOCATIONS = {
    "mumbai": { lat: 19.0760, lon: 72.8777, label: "Mumbai, Maharashtra" },
    "navi mumbai": { lat: 19.0330, lon: 73.0297, label: "Navi Mumbai, Maharashtra" },
    "thane": { lat: 19.2183, lon: 72.9781, label: "Thane, Maharashtra" },
    "andheri": { lat: 19.1136, lon: 72.8697, label: "Andheri, Mumbai" },
    "bandra": { lat: 19.0596, lon: 72.8295, label: "Bandra, Mumbai" },
    "delhi": { lat: 28.6139, lon: 77.2090, label: "New Delhi" },
    "new delhi": { lat: 28.6139, lon: 77.2090, label: "New Delhi" },
    "connaught place": { lat: 28.6315, lon: 77.2167, label: "Connaught Place, New Delhi" },
    "gurugram": { lat: 28.4595, lon: 77.0266, label: "Gurugram, Haryana" },
    "gurgaon": { lat: 28.4595, lon: 77.0266, label: "Gurugram, Haryana" },
    "noida": { lat: 28.5355, lon: 77.3910, label: "Noida, Uttar Pradesh" },
    "bengaluru": { lat: 12.9716, lon: 77.5946, label: "Bengaluru, Karnataka" },
    "bangalore": { lat: 12.9716, lon: 77.5946, label: "Bengaluru, Karnataka" },
    "indiranagar": { lat: 12.9784, lon: 77.6408, label: "Indiranagar, Bengaluru" },
    "hyderabad": { lat: 17.3850, lon: 78.4867, label: "Hyderabad, Telangana" },
    "chennai": { lat: 13.0827, lon: 80.2707, label: "Chennai, Tamil Nadu" },
    "kolkata": { lat: 22.5726, lon: 88.3639, label: "Kolkata, West Bengal" },
    "ahmedabad": { lat: 23.0225, lon: 72.5714, label: "Ahmedabad, Gujarat" },
    "surat": { lat: 21.1702, lon: 72.8311, label: "Surat, Gujarat" },
    "nashik": { lat: 19.9975, lon: 73.7898, label: "Nashik, Maharashtra" },
    "nagpur": { lat: 21.1458, lon: 79.0882, label: "Nagpur, Maharashtra" },
    "jaipur": { lat: 26.9124, lon: 75.7873, label: "Jaipur, Rajasthan" },
    "lucknow": { lat: 26.8467, lon: 80.9462, label: "Lucknow, Uttar Pradesh" },
    "chandigarh": { lat: 30.7333, lon: 76.7794, label: "Chandigarh" },
    "kochi": { lat: 9.9312, lon: 76.2673, label: "Kochi, Kerala" },
    "indore": { lat: 22.7196, lon: 75.8577, label: "Indore, Madhya Pradesh" },
    "bhopal": { lat: 23.2599, lon: 77.4126, label: "Bhopal, Madhya Pradesh" },
    "goa": { lat: 15.2993, lon: 74.1240, label: "Goa" },
    "pune": { lat: 18.5204, lon: 73.8567, label: "Pune, Maharashtra" },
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
    "aundh": { lat: 18.5590, lon: 73.8077, label: "Aundh, Pune" },
    "wakad": { lat: 18.5987, lon: 73.7615, label: "Wakad, Pune" },
    "hinjewadi": { lat: 18.5913, lon: 73.7389, label: "Hinjewadi, Pune" }
  };

  const state = {
    lat: DEFAULT_COORDS.lat,
    lon: DEFAULT_COORDS.lon,
    locationLabel: "",
    hasCustomLocation: false,
    condition: "heart",
    searchQuery: "",
    activeSlide: 0,
    sliderTimer: null,
    pollTimer: null,
    activeRequestId: null,
    hospitalFilter: "all",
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
        const q = searchInput.value.trim();
        const condSearch = document.getElementById("condition-search-input");
        if (q) {
          const matches = findMatchingConditions(q);
          if (matches.length > 0) {
            state.searchQuery = "";
            if (condSearch) condSearch.value = q;
            selectCondition(matches[0].id);
            renderConditionSearch(q);
          } else {
            state.searchQuery = q.toLowerCase();
            fetchAndRenderHospitals();
          }
        }
        scrollToElement(document.getElementById("finder"));
      });
    }

    initNavDropdowns();
  }

  function initNavDropdowns() {
    const dropdowns = Array.from(document.querySelectorAll(".nav-dropdown"));
    if (!dropdowns.length) return;

    function closeAll(except) {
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

      function openDropdown(pin) {
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        closeAll(dd);
        dd.classList.add("is-open");
        if (pin) dd.dataset.clickPinned = "true";
        if (trigger) trigger.setAttribute("aria-expanded", "true");
      }

      function scheduleClose() {
        if (dd.dataset.clickPinned === "true") return;
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = setTimeout(function () {
          dd.classList.remove("is-open");
          if (trigger) trigger.setAttribute("aria-expanded", "false");
        }, 220);
      }

      dd.addEventListener("mouseenter", function () {
        openDropdown(false);
      });

      dd.addEventListener("mouseleave", function () {
        scheduleClose();
      });

      if (trigger) {
        trigger.setAttribute("aria-expanded", "false");
        trigger.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          const alreadyPinned = dd.classList.contains("is-open") && dd.dataset.clickPinned === "true";
          if (alreadyPinned) {
            closeAll(null);
          } else {
            openDropdown(true);
          }
        });
      }

      if (menu) {
        menu.querySelectorAll("a").forEach(function (item) {
          item.addEventListener("click", function () {
            closeAll(null);
          });
        });
      }
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".nav-dropdown")) {
        closeAll(null);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeAll(null);
      }
    });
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

    function setLocationInputs(val) {
      const heroInput = document.getElementById("instant-location");
      const finderInput = document.getElementById("finder-location-input");
      if (heroInput) heroInput.value = val;
      if (finderInput) finderInput.value = val;
    }

    function updateGpsStatusText(text) {
      const gpsText = document.getElementById("gps-status-text");
      if (gpsText && gpsText.querySelector("span")) {
        gpsText.querySelector("span").textContent = text;
      }
    }

    // Expose location helpers on window-local scope via closure-safe references
    window.__mediRouteLocationHelpers = {
      setLocationInputs: setLocationInputs,
      updateGpsStatusText: updateGpsStatusText
    };

    const instantForm = document.getElementById("instant-finder-form");
    const instantSelect = document.getElementById("instant-condition");
    const instantLocation = document.getElementById("instant-location");
    const instantGpsBtn = document.getElementById("instant-gps-btn");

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
        const rawText = instantLocation ? instantLocation.value.trim() : "";
        selectCondition(instantSelect.value || "heart");
        if (rawText && !rawText.toLowerCase().includes("detecting")) {
          resolveAndApplyLocation(rawText);
        }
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
    const countEl = document.getElementById("hospitals-count-summary");
    if (!container) return;

    let list = Array.isArray(hospitals) ? hospitals.slice() : [];
    if (state.searchQuery) {
      const matched = list.filter(function (h) {
        return String(h.name || "").toLowerCase().includes(state.searchQuery);
      });
      if (matched.length > 0) list = matched;
    }

    if (list.length === 0) {
      if (countEl) countEl.textContent = "0 hospitals found";
      container.innerHTML = renderFallback108Card();
      return;
    }

    const eligibleList = list.filter(function (h) { return Boolean(h.eligible); });
    const ineligibleList = list.filter(function (h) { return !h.eligible; });

    if (countEl) {
      countEl.textContent = list.length + " nearby · " + eligibleList.length + " eligible now";
    }

    const ordered = state.hospitalFilter === "eligible"
      ? eligibleList
      : eligibleList.concat(ineligibleList);

    let html = "";
    if (eligibleList.length === 0) {
      html += renderFallback108Card();
    }

    let eligibleRank = 0;
    ordered.forEach(function (h) {
      const isEligible = Boolean(h.eligible);
      if (isEligible) eligibleRank += 1;
      const isRecommended = isEligible && eligibleRank === 1;
      const rowClass = [
        "hospital-row",
        isRecommended ? "is-recommended" : "",
        !isEligible ? "is-ineligible" : ""
      ].filter(Boolean).join(" ");

      const statusBadge = isRecommended
        ? '<span class="hospital-row-status is-recommended">Recommended #1</span>'
        : isEligible
          ? '<span class="hospital-row-status is-eligible">Eligible</span>'
          : '<span class="hospital-row-status is-ineligible">Not Eligible</span>';

      const summaryTail = isEligible
        ? '<span><strong>' + escapeHtml(h.bedsFree) + '</strong> beds free</span><span aria-hidden="true">&middot;</span><span>' + escapeHtml(h.doctorOnDuty) + '</span>'
        : '<span class="hospital-row-reason">' + escapeHtml((Array.isArray(h.reasons) && h.reasons[0]) || "Unavailable for this condition") + '</span>';

      html +=
        '<div class="' + rowClass + '" role="button" tabindex="0" data-hospital-id="' + escapeHtml(h.hospitalId) + '" aria-label="View details for ' + escapeHtml(h.name) + '">' +
          '<div class="hospital-row-main">' +
            '<div class="hospital-row-title-line">' +
              '<h3 class="hospital-row-name">' + escapeHtml(h.name) + '</h3>' +
              statusBadge +
            '</div>' +
            '<div class="hospital-row-meta">' +
              '<span><strong>' + escapeHtml(h.km) + ' km</strong></span>' +
              '<span aria-hidden="true">&middot;</span>' +
              '<span>~<strong>' + escapeHtml(h.etaMin) + ' min</strong> ETA</span>' +
              '<span aria-hidden="true">&middot;</span>' +
              summaryTail +
            '</div>' +
          '</div>' +
          '<button type="button" class="hospital-row-arrow-btn" data-hospital-id="' + escapeHtml(h.hospitalId) + '" aria-label="Open details for ' + escapeHtml(h.name) + '">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M5 12h14M13 6l6 6-6 6"/>' +
            '</svg>' +
          '</button>' +
        '</div>';
    });

    container.innerHTML = html;

    container.querySelectorAll(".hospital-row").forEach(function (row) {
      const hospitalId = row.getAttribute("data-hospital-id");
      row.addEventListener("click", function () {
        openHospitalDetailsModal(hospitalId);
      });
      row.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openHospitalDetailsModal(hospitalId);
        }
      });
    });
  }

  let currentModalHospitalId = null;

  function closeHospitalDetailsModal() {
    const modal = document.getElementById("modal-hospital-details");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    currentModalHospitalId = null;
  }

  function openHospitalDetailsModal(hospitalId) {
    const modal = document.getElementById("modal-hospital-details");
    if (!modal || !hospitalId) return;
    const list = Array.isArray(state.lastHospitals) ? state.lastHospitals : [];
    const h = list.find(function (item) { return item.hospitalId === hospitalId; });
    if (!h) return;

    currentModalHospitalId = h.hospitalId;
    const eligibleList = list.filter(function (item) { return Boolean(item.eligible); });
    const isEligible = Boolean(h.eligible);
    const isRecommended = isEligible && eligibleList.length > 0 && eligibleList[0].hospitalId === h.hospitalId;
    const freshness = formatMinutesAgo(h.lastUpdated);

    const badgesEl = document.getElementById("hosp-modal-badges");
    const nameEl = document.getElementById("hosp-modal-name");
    const addrEl = document.getElementById("hosp-modal-address");
    const kmEl = document.getElementById("hosp-modal-km");
    const etaEl = document.getElementById("hosp-modal-eta");
    const bedsEl = document.getElementById("hosp-modal-beds");
    const docEl = document.getElementById("hosp-modal-doctor");
    const reasonsBox = document.getElementById("hosp-modal-reasons-box");
    const reasonsList = document.getElementById("hosp-modal-reasons-list");
    const freshEl = document.getElementById("hosp-modal-freshness");
    const callBtn = document.getElementById("hosp-modal-call-btn");
    const confirmBtn = document.getElementById("hosp-modal-confirm-btn");

    if (badgesEl) {
      badgesEl.innerHTML =
        (isRecommended ? '<span class="badge badge-primary">Recommended #1</span>' : "") +
        (isEligible
          ? '<span class="badge badge-ready">Eligible Now</span>'
          : '<span class="badge badge-danger">Not Eligible</span>') +
        (h.category ? '<span class="badge badge-primary">' + escapeHtml(h.category) + "</span>" : "");
    }
    if (nameEl) nameEl.textContent = h.name || "Hospital";
    if (addrEl) addrEl.textContent = h.address || "";
    if (kmEl) kmEl.textContent = (h.km != null ? h.km : "—") + " km";
    if (etaEl) etaEl.textContent = (h.etaMin != null ? h.etaMin : "—") + " min";
    if (bedsEl) bedsEl.textContent = (h.bedsFree != null ? h.bedsFree : 0) + " free";
    if (docEl) docEl.textContent = h.doctorOnDuty || "On-duty specialist";

    if (reasonsBox && reasonsList) {
      if (!isEligible && Array.isArray(h.reasons) && h.reasons.length > 0) {
        reasonsList.innerHTML = h.reasons.map(function (r) {
          return "<li>" + escapeHtml(r) + "</li>";
        }).join("");
        reasonsBox.style.display = "block";
      } else {
        reasonsList.innerHTML = "";
        reasonsBox.style.display = "none";
      }
    }

    if (freshEl) {
      freshEl.textContent = freshness.stale
        ? "Capacity status: Stale (>10 min) — " + freshness.label
        : "Capacity status: Live (" + freshness.label + ")";
    }

    if (callBtn) {
      const phone = h.phone || "108";
      callBtn.setAttribute("href", "tel:" + phone);
      callBtn.textContent = "Call (" + phone + ")";
    }

    if (confirmBtn) {
      if (isEligible) {
        confirmBtn.disabled = false;
        confirmBtn.removeAttribute("aria-disabled");
        confirmBtn.className = "btn btn-primary";
        confirmBtn.textContent = "Confirm & Alert Hospital";
      } else {
        confirmBtn.disabled = true;
        confirmBtn.setAttribute("aria-disabled", "true");
        confirmBtn.className = "btn btn-secondary-outline";
        confirmBtn.textContent = "Unavailable for Condition";
      }
    }

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }

  function initHospitalDetailsModal() {
    const modal = document.getElementById("modal-hospital-details");
    const closeBtn = document.getElementById("hosp-modal-close");
    const confirmBtn = document.getElementById("hosp-modal-confirm-btn");

    if (closeBtn) closeBtn.addEventListener("click", closeHospitalDetailsModal);
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeHospitalDetailsModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal && modal.classList.contains("is-open")) {
        closeHospitalDetailsModal();
      }
    });
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        const hid = currentModalHospitalId;
        if (!hid) return;
        closeHospitalDetailsModal();
        confirmAndAlertHospital(hid, confirmBtn);
      });
    }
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

      if (state.hasCustomLocation && state.lastHospitals.length > 0) {
        const distances = state.lastHospitals
          .map(function (h) { return Number(h.km); })
          .filter(function (km) { return Number.isFinite(km); });
        const minKm = distances.length > 0 ? Math.min.apply(null, distances) : 0;
        if (minKm > 50) {
          renderFeedback(
            "warning",
            "Showing distance from " + (state.locationLabel || "your location") +
            ". Live hospital capacity in this demo network is currently seeded in Pune (~" +
            Math.round(minKm) + " km away) — call 108 or 112 for local emergency dispatch."
          );
        }
      }
    } catch (err) {
      container.innerHTML = renderFallback108Card();
      renderFeedback("error", err && err.message ? err.message : "Could not load hospitals right now.");
    }
  }

  const ACTIVE_REQUEST_STORAGE_KEY = "mediroute_active_request_v1";

  function loadStoredActiveRequest() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(ACTIVE_REQUEST_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.requestId ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveStoredActiveRequest(data) {
    try {
      if (window.localStorage && data && data.requestId) {
        window.localStorage.setItem(ACTIVE_REQUEST_STORAGE_KEY, JSON.stringify(data));
      }
    } catch (_) {}
  }

  function clearStoredActiveRequest() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    state.activeRequestId = null;
    try {
      if (window.localStorage) {
        window.localStorage.removeItem(ACTIVE_REQUEST_STORAGE_KEY);
      }
    } catch (_) {}
    const tab = document.getElementById("request-status-tab");
    if (tab) tab.style.display = "none";
    const box = document.getElementById("emergency-tracking");
    if (box) box.innerHTML = "";
  }

  const EMERGENCY_CONDITIONS = [
    // Most common (1-8 in order)
    { id: "heart", label: "Heart attack / chest pain", category: "Most common", keywords: "heart attack cardiac chest pain angina mi arrest palpitations" },
    { id: "stroke", label: "Stroke", category: "Most common", keywords: "stroke brain neuro paralysis slurred speech face droop numbness tia" },
    { id: "trauma", label: "Accident / road trauma", category: "Most common", keywords: "accident road trauma crash collision fall injury emergency" },
    { id: "breathing", label: "Breathing difficulty / asthma attack", category: "Most common", keywords: "breathing difficulty shortness of breath asthma attack wheezing hypoxia oxygen respiratory copd" },
    { id: "bleeding", label: "Severe bleeding", category: "Most common", keywords: "severe bleeding hemorrhage blood loss cut wound laceration" },
    { id: "pregnancy", label: "Pregnancy / delivery emergency", category: "Most common", keywords: "pregnancy delivery labor maternity obstetric birth contractions water broke" },
    { id: "surgery", label: "Surgery required", category: "Most common", keywords: "surgery required operation appendicitis acute abdomen ot surgeon" },
    { id: "not_sure", label: "Not sure", category: "Most common", keywords: "not sure general emergency fever weakness fainting dizziness vomiting dehydration other" },
    // Grouped under "More emergencies"
    { id: "fracture", label: "Fracture", category: "Injury", keywords: "fracture broken bone dislocation ortho ankle arm leg spine" },
    { id: "head_injury", label: "Head injury", category: "Injury", keywords: "head injury concussion skull trauma brain bleed fainting" },
    { id: "burns", label: "Burns", category: "Injury", keywords: "burns fire scald chemical electrical burn skin" },
    { id: "poisoning", label: "Poisoning / overdose", category: "Poisoning and bites", keywords: "poisoning overdose chemical toxin drug pills swallowed" },
    { id: "bite", label: "Snake or animal bite", category: "Poisoning and bites", keywords: "snake bite dog bite animal bite scorpion sting venom rabies" },
    { id: "seizure", label: "Seizure / epilepsy", category: "Neurological", keywords: "seizure epilepsy fits convulsions shaking unconscious" },
    { id: "allergy", label: "Severe allergic reaction / anaphylaxis", category: "Allergy", keywords: "allergy allergic reaction anaphylaxis swelling hives rash throat closing" },
    { id: "choking", label: "Choking", category: "Allergy", keywords: "choking airway blocked swallowed object cant breathe" },
    { id: "diabetic", label: "Diabetic emergency (very high or low sugar)", category: "Medical", keywords: "diabetic diabetes blood sugar hypoglycemia hyperglycemia insulin ketoacidosis" },
    { id: "kidney", label: "Kidney / dialysis emergency", category: "Medical", keywords: "kidney renal dialysis failure urine retention stone" },
    { id: "pediatric", label: "Newborn / pediatric emergency", category: "Children", keywords: "newborn baby infant child pediatric kid high fever" },
    { id: "mental_health", label: "Mental health crisis", category: "Mental health", keywords: "mental health crisis panic suicidal psychiatric distress" },
    { id: "eye_injury", label: "Eye injury", category: "Eye / ENT", keywords: "eye injury vision chemical splash foreign object trauma" },
    { id: "ent", label: "ENT emergency", category: "Eye / ENT", keywords: "ent ear nose throat nosebleed epistaxis ear pain tonsil" }
  ];

  function normalizeConditionId(cond) {
    const key = String(cond || "heart").toLowerCase();
    if (key === "neuro") return "stroke";
    if (key === "other") return "not_sure";
    if (key === "accident") return "trauma";
    if (key === "cardiac") return "heart";
    return key;
  }

  function getConditionMeta(cond) {
    const id = normalizeConditionId(cond);
    return EMERGENCY_CONDITIONS.find(function (c) { return c.id === id; }) || EMERGENCY_CONDITIONS[0];
  }

  function formatConditionName(cond) {
    return getConditionMeta(cond).label;
  }

  function findMatchingConditions(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return EMERGENCY_CONDITIONS.filter(function (c) {
      const haystack = (c.label + " " + c.category + " " + c.keywords).toLowerCase();
      return tokens.every(function (tok) { return haystack.includes(tok); });
    });
  }

  function formatTimeLabel(isoStr) {
    if (!isoStr) return "Just now";
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return "Just now";
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (_) {
      return "Just now";
    }
  }

  function updateRequestStatusTab(requestId, statusData) {
    const tab = document.getElementById("request-status-tab");
    if (!tab || !requestId || !statusData) return;

    const isReady = String(statusData.status || "").toUpperCase() === "READY";
    const badgeEl = document.getElementById("request-tab-badge");
    const idEl = document.getElementById("request-tab-id");
    const hospEl = document.getElementById("request-tab-hospital");
    const subEl = document.getElementById("request-tab-sub");
    const openBtn = document.getElementById("request-tab-open-btn");

    tab.style.display = "flex";
    tab.classList.toggle("is-ready", isReady);

    if (badgeEl) {
      badgeEl.className = "badge " + (isReady ? "badge-ready" : "badge-primary");
      badgeEl.textContent = isReady ? "Accepted & Ready" : "Alert Sent";
    }
    if (idEl) idEl.textContent = requestId;
    if (hospEl) hospEl.textContent = statusData.hospitalName || "Selected Hospital";
    if (subEl) {
      subEl.textContent = isReady
        ? "Hospital confirmed your request and is ready for admission."
        : "Waiting for hospital staff to confirm...";
    }
    if (openBtn) {
      openBtn.textContent = isReady ? "View Confirmation" : "View Status";
    }
  }

  function closeHospitalAcceptedModal() {
    const modal = document.getElementById("modal-hospital-accepted");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }

  function openHospitalAcceptedModal(requestId, statusData) {
    const modal = document.getElementById("modal-hospital-accepted");
    if (!modal || !statusData) return;

    const isReady = String(statusData.status || "").toUpperCase() === "READY";
    const pillEl = document.getElementById("accepted-status-pill");
    const titleEl = document.getElementById("accepted-modal-title");
    const bannerEl = modal.querySelector(".accepted-modal-banner");
    const hospEl = document.getElementById("accepted-hospital-name");
    const idEl = document.getElementById("accepted-request-id");
    const statusEl = document.getElementById("accepted-request-status");
    const timeEl = document.getElementById("accepted-confirmed-time");
    const etaEl = document.getElementById("accepted-eta");
    const ambEl = document.getElementById("accepted-ambulance");
    const callBtn = document.getElementById("accepted-call-hospital-btn");

    if (pillEl) {
      pillEl.textContent = isReady ? "Hospital Accepted Request" : "Emergency Alert Sent";
      pillEl.className = "auth-logo-pill " + (isReady ? "accepted-pill" : "");
    }
    if (titleEl) {
      titleEl.textContent = isReady
        ? "Hospital Is Ready For Your Arrival"
        : "Waiting For Hospital Confirmation";
    }
    if (bannerEl) {
      bannerEl.textContent = isReady
        ? "The receiving emergency department has confirmed your pre-arrival alert and is preparing your bed and duty team."
        : "Your emergency alert has been delivered to the hospital staff portal. This page updates automatically as soon as they tap Ready.";
    }
    if (hospEl) hospEl.textContent = statusData.hospitalName || "Selected Hospital";
    if (idEl) idEl.textContent = requestId || "—";
    if (statusEl) {
      statusEl.textContent = isReady ? "ACCEPTED / READY" : "ALERTED (WAITING)";
      statusEl.style.color = isReady ? "var(--color-secondary)" : "var(--color-primary)";
    }
    if (timeEl) {
      timeEl.textContent = isReady
        ? formatTimeLabel(statusData.ackAt || new Date().toISOString())
        : "Pending";
    }
    if (etaEl) {
      const etaVal = statusData.etaMin || statusData.hospitalEtaMin;
      etaEl.textContent = etaVal ? etaVal + " min" : formatConditionName(statusData.condition);
    }

    const amb = statusData.ambulance || statusData.ambulanceInfo;
    if (ambEl) {
      ambEl.textContent = amb
        ? amb.operator + " (ETA " + amb.etaMin + " min, " + amb.phone + ")"
        : "No unit assigned in demo — call 108 / 112 if transport needed";
    }

    const stored = loadStoredActiveRequest();
    const hospPhone = statusData.hospitalPhone || (stored && stored.hospitalPhone) || "108";
    if (callBtn) {
      callBtn.setAttribute("href", "tel:" + hospPhone);
      callBtn.textContent = hospPhone === "108" ? "Call 108 Emergency" : "Call Hospital (" + hospPhone + ")";
    }

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }

  function renderTrackingStatus(requestId, statusData) {
    const box = document.getElementById("emergency-tracking");
    const isReady = String(statusData.status || "").toUpperCase() === "READY";
    const amb = statusData.ambulance || statusData.ambulanceInfo;

    updateRequestStatusTab(requestId, statusData);

    if (!box) return;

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
              (isReady ? "Accepted — Hospital is ready" : "Alert Sent — Polling every 2.5s") +
            "</span>" +
            '<h3 style="margin-top:0.5rem;">' + escapeHtml(statusData.hospitalName || "Selected Hospital") + "</h3>" +
          "</div>" +
          '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
            '<strong>Request ' + escapeHtml(requestId) + "</strong>" +
            (isReady ? '<button type="button" id="open-accepted-popup-btn" class="btn btn-primary btn-sm">View Acceptance Card</button>' : "") +
            '<button type="button" id="clear-tracking-btn" class="btn btn-secondary-outline btn-sm">Dismiss</button>' +
          "</div>" +
        "</div>" +
        ambHtml +
        '<p style="margin-bottom:0;">' +
          (isReady
            ? "The emergency team has accepted your pre-arrival alert and is prepared for admission."
            : "Waiting for hospital staff acknowledgement in the Hospital Portal...") +
        "</p>" +
      "</div>";

    const popupBtn = document.getElementById("open-accepted-popup-btn");
    if (popupBtn) {
      popupBtn.addEventListener("click", function () {
        const latestStored = loadStoredActiveRequest() || statusData;
        openHospitalAcceptedModal(requestId, latestStored);
      });
    }

    const clearBtn = document.getElementById("clear-tracking-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        clearStoredActiveRequest();
      });
    }
  }

  function handleLatestEmergencyState(requestId, latest) {
    if (!requestId || !latest) return;
    const prev = loadStoredActiveRequest() || {};
    const merged = Object.assign({}, prev, latest, { requestId: requestId });
    const isReady = String(merged.status || "").toUpperCase() === "READY";

    if (isReady && !prev.ackPopupShown) {
      merged.ackPopupShown = true;
      saveStoredActiveRequest(merged);
      renderTrackingStatus(requestId, merged);
      openHospitalAcceptedModal(requestId, merged);
    } else {
      saveStoredActiveRequest(merged);
      renderTrackingStatus(requestId, merged);
    }

    if (isReady && state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  async function checkActiveRequestNow() {
    if (!state.activeRequestId || !window.MediRouteApi) return;
    try {
      const latest = await window.MediRouteApi.getEmergency(state.activeRequestId);
      handleLatestEmergencyState(state.activeRequestId, latest);
    } catch (err) {
      const msg = (err && err.message) ? err.message.toLowerCase() : "";
      if (msg.includes("not found")) {
        clearStoredActiveRequest();
      } else {
        renderFeedback("warning", (err && err.message) || "Status refresh delayed. Retrying...");
      }
    }
  }

  function startEmergencyPolling(requestId, initialStatus) {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    state.activeRequestId = requestId;
    handleLatestEmergencyState(requestId, initialStatus);

    if (String(initialStatus.status || "").toUpperCase() === "READY") return;

    state.pollTimer = setInterval(checkActiveRequestNow, 2500);
  }

  function initAcceptancePopupAndTab() {
    const closeBtn = document.getElementById("accepted-modal-close");
    const closeFooterBtn = document.getElementById("accepted-close-btn");
    const viewTrackerBtn = document.getElementById("accepted-view-tracker-btn");
    const modal = document.getElementById("modal-hospital-accepted");
    const tabOpenBtn = document.getElementById("request-tab-open-btn");
    const tabDismissBtn = document.getElementById("request-tab-dismiss-btn");

    if (closeBtn) closeBtn.addEventListener("click", closeHospitalAcceptedModal);
    if (closeFooterBtn) closeFooterBtn.addEventListener("click", closeHospitalAcceptedModal);
    if (viewTrackerBtn) {
      viewTrackerBtn.addEventListener("click", function () {
        closeHospitalAcceptedModal();
        scrollToElement(document.getElementById("emergency-tracking"));
      });
    }
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeHospitalAcceptedModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal && modal.classList.contains("is-open")) {
        closeHospitalAcceptedModal();
      }
    });

    if (tabOpenBtn) {
      tabOpenBtn.addEventListener("click", function () {
        const stored = loadStoredActiveRequest();
        if (stored) {
          openHospitalAcceptedModal(stored.requestId, stored);
        }
      });
    }
    if (tabDismissBtn) {
      tabDismissBtn.addEventListener("click", function () {
        clearStoredActiveRequest();
      });
    }

    window.addEventListener("focus", checkActiveRequestNow);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) checkActiveRequestNow();
    });
    window.addEventListener("storage", function (e) {
      if (!e || !e.key) return;
      if (e.key === "mediroute_blueprint_pune_v2" || e.key === ACTIVE_REQUEST_STORAGE_KEY) {
        checkActiveRequestNow();
      }
    });

    const saved = loadStoredActiveRequest();
    if (saved && saved.requestId) {
      state.activeRequestId = saved.requestId;
      renderTrackingStatus(saved.requestId, saved);
      checkActiveRequestNow();
      if (String(saved.status || "").toUpperCase() !== "READY") {
        state.pollTimer = setInterval(checkActiveRequestNow, 2500);
      }
    }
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
          requestId: created.requestId,
          status: created.status || "ALERTED",
          hospitalId: hospitalId,
          hospitalName: created.hospitalName || (chosenHosp ? chosenHosp.name : hospitalId),
          hospitalPhone: (chosenHosp && chosenHosp.phone) || "108",
          condition: state.condition,
          etaMin: created.etaMin || (chosenHosp && chosenHosp.etaMin) || null,
          ambulance: created.ambulance || null,
          createdAt: created.createdAt || new Date().toISOString(),
          ackPopupShown: false
        };
        saveStoredActiveRequest(initialData);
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

  function renderConditionSearch(query) {
    const resultsBox = document.getElementById("condition-search-results");
    const defaultBrowser = document.getElementById("condition-default-browser");
    const clearBtn = document.getElementById("condition-search-clear");
    if (!resultsBox || !defaultBrowser) return;

    const trimmed = String(query || "").trim();
    if (clearBtn) clearBtn.hidden = trimmed.length === 0;

    if (!trimmed) {
      resultsBox.hidden = true;
      resultsBox.innerHTML = "";
      defaultBrowser.hidden = false;
      return;
    }

    defaultBrowser.hidden = true;
    resultsBox.hidden = false;

    const matches = findMatchingConditions(trimmed);
    if (matches.length === 0) {
      resultsBox.innerHTML =
        '<div class="condition-search-empty">' +
          '<span>No exact condition matched "' + escapeHtml(trimmed) + '". Use general emergency routing to reach the nearest open ER.</span>' +
          '<button type="button" class="condition-chip-btn" id="search-fallback-not-sure">Route to Nearest General ER (Not sure)</button>' +
        "</div>";
      const fallbackBtn = document.getElementById("search-fallback-not-sure");
      if (fallbackBtn) {
        fallbackBtn.addEventListener("click", function () {
          selectCondition("not_sure");
        });
      }
      return;
    }

    resultsBox.innerHTML =
      '<div class="condition-suggestions-header">' +
        '<span class="condition-suggestions-label">Matching emergency conditions (' + matches.length + ")</span>" +
        '<span class="condition-suggestions-hint">Tap any match to check hospitals</span>' +
      "</div>" +
      '<div class="condition-suggestions-grid" role="group" aria-label="Matching emergency conditions">' +
        matches.map(function (c) {
          const isSelected = c.id === state.condition;
          return (
            '<button type="button" class="condition-chip-btn ' + (isSelected ? "is-selected" : "") + '" data-condition="' + escapeHtml(c.id) + '" aria-pressed="' + String(isSelected) + '">' +
              '<span>' + escapeHtml(c.label) + '</span>' +
              '<span class="search-match-cat">' + escapeHtml(c.category) + "</span>" +
            "</button>"
          );
        }).join("") +
      "</div>";

    resultsBox.querySelectorAll("[data-condition]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const cond = btn.getAttribute("data-condition") || "not_sure";
        state.searchQuery = "";
        selectCondition(cond);
        renderConditionSearch(trimmed);
      });
    });
  }

  function selectCondition(cond) {
    const normalized = normalizeConditionId(cond);
    state.condition = normalized;
    const meta = getConditionMeta(normalized);

    document.querySelectorAll("[data-condition]").forEach(function (btn) {
      const match = btn.getAttribute("data-condition") === normalized;
      btn.classList.toggle("is-selected", match);
      btn.setAttribute("aria-pressed", String(match));
    });

    const activeLabelEl = document.getElementById("active-condition-label");
    if (activeLabelEl) {
      activeLabelEl.textContent = meta.id === "not_sure"
        ? "Not sure (nearest general emergency department)"
        : meta.label;
    }

    const instantSelect = document.getElementById("instant-condition");
    if (instantSelect) {
      const hasOption = Array.from(instantSelect.options).some(function (opt) {
        return opt.value === normalized;
      });
      if (hasOption) {
        instantSelect.value = normalized;
      }
    }
    fetchAndRenderHospitals();
  }

  function applyResolvedLocation(lat, lon, label, skipFetch) {
    state.lat = Number(Number(lat).toFixed(5));
    state.lon = Number(Number(lon).toFixed(5));
    state.locationLabel = label;
    state.hasCustomLocation = true;

    const helpers = window.__mediRouteLocationHelpers;
    if (helpers) {
      helpers.updateGpsStatusText("Location: " + label);
      helpers.setLocationInputs(label);
    }
    if (!skipFetch) {
      fetchAndRenderHospitals();
    }
  }

  async function resolveAndApplyLocation(rawQuery) {
    const trimmed = String(rawQuery || "").trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const helpers = window.__mediRouteLocationHelpers;

    // 1. Check exact / substring match against known Indian cities & areas
    const sortedKeys = Object.keys(KNOWN_LOCATIONS).sort(function (a, b) {
      return b.length - a.length;
    });
    const matchedKey = sortedKeys.find(function (k) {
      return lower === k || lower.includes(k);
    });
    if (matchedKey) {
      const loc = KNOWN_LOCATIONS[matchedKey];
      applyResolvedLocation(loc.lat, loc.lon, loc.label);
      return;
    }

    // 2. Forward-geocode any city, town, or street address via OpenStreetMap Nominatim
    if (helpers) {
      helpers.updateGpsStatusText("Looking up \"" + trimmed + "\"...");
    }
    try {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { controller.abort(); }, 5000) : null;
      const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(trimmed);
      const res = await fetch(url, {
        headers: { "Accept": "application/json" },
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const results = await res.json();
        if (Array.isArray(results) && results.length > 0 && results[0].lat && results[0].lon) {
          const shortName = String(results[0].display_name || trimmed)
            .split(",")
            .slice(0, 2)
            .map(function (part) { return part.trim(); })
            .filter(Boolean)
            .join(", ");
          applyResolvedLocation(results[0].lat, results[0].lon, shortName || trimmed);
          return;
        }
      }
    } catch (_) {
      // Network offline or timeout
    }

    if (helpers) {
      helpers.updateGpsStatusText("Could not locate \"" + trimmed + "\" — try a city name or tap Use My GPS Location");
    }
  }

  async function reverseGeocodeCoords(lat, lon) {
    const fallbackLabel = "GPS (" + lat.toFixed(4) + ", " + lon.toFixed(4) + ")";
    try {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { controller.abort(); }, 4500) : null;
      const url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" + encodeURIComponent(lat) + "&lon=" + encodeURIComponent(lon);
      const res = await fetch(url, {
        headers: { "Accept": "application/json" },
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const addr = data && data.address ? data.address : {};
        const area = addr.suburb || addr.neighbourhood || addr.city_district || addr.town || addr.village || "";
        const city = addr.city || addr.state_district || addr.county || addr.state || "";
        const parts = [area, city].filter(Boolean);
        const unique = parts.filter(function (item, idx) {
          return parts.indexOf(item) === idx;
        });
        if (unique.length > 0) {
          return unique.join(", ");
        }
      }
    } catch (_) {
      // Offline or rate-limited — fall back to coordinates
    }
    return fallbackLabel;
  }

  function triggerGpsDetection(options) {
    const opts = options || {};
    const gpsBtn = document.getElementById("use-gps-btn");
    const helpers = window.__mediRouteLocationHelpers;

    if (!navigator.geolocation) {
      if (!opts.silentOnDenied && helpers) {
        helpers.updateGpsStatusText("GPS not supported in this browser — enter any city or area");
      }
      return;
    }

    if (gpsBtn) {
      gpsBtn.disabled = true;
      gpsBtn.textContent = "Locating...";
    }

    navigator.geolocation.getCurrentPosition(
      async function (pos) {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        applyResolvedLocation(lat, lon, "GPS (" + lat.toFixed(4) + ", " + lon.toFixed(4) + ")");
        if (gpsBtn) {
          gpsBtn.disabled = false;
          gpsBtn.textContent = "Refresh GPS";
        }
        const readableName = await reverseGeocodeCoords(lat, lon);
        if (readableName && state.lat === lat && state.lon === lon) {
          applyResolvedLocation(lat, lon, readableName, true);
        }
      },
      function () {
        if (!opts.silentOnDenied && helpers) {
          helpers.updateGpsStatusText("Location permission denied — enter any city or area manually");
          const instantLoc = document.getElementById("instant-location");
          if (instantLoc && instantLoc.value.includes("Detecting")) {
            instantLoc.value = "";
          }
        }
        if (gpsBtn) {
          gpsBtn.disabled = false;
          gpsBtn.textContent = "Use My GPS Location";
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function initFinder() {
    const gpsBtn = document.getElementById("use-gps-btn");
    const finderLocInput = document.getElementById("finder-location-input");
    const finderLocBtn = document.getElementById("finder-location-btn");
    const searchInput = document.getElementById("condition-search-input");
    const clearBtn = document.getElementById("condition-search-clear");
    const moreBtn = document.getElementById("more-emergencies-btn");
    const moreBtnLabel = document.getElementById("more-emergencies-btn-label");
    const morePanel = document.getElementById("more-emergencies-panel");

    document.querySelectorAll("[data-condition]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.searchQuery = "";
        selectCondition(btn.getAttribute("data-condition") || "not_sure");
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        renderConditionSearch(searchInput.value);
      });
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          const matches = findMatchingConditions(searchInput.value);
          if (matches.length > 0) {
            selectCondition(matches[0].id);
            renderConditionSearch(searchInput.value);
          }
        }
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener("click", function () {
        searchInput.value = "";
        renderConditionSearch("");
        searchInput.focus();
      });
    }

    if (moreBtn && morePanel) {
      moreBtn.addEventListener("click", function () {
        const isExpanded = moreBtn.getAttribute("aria-expanded") === "true";
        const nextExpanded = !isExpanded;
        moreBtn.setAttribute("aria-expanded", String(nextExpanded));
        if (moreBtnLabel) {
          moreBtnLabel.textContent = nextExpanded ? "Fewer emergencies" : "More emergencies";
        }
        if (nextExpanded) {
          morePanel.hidden = false;
          requestAnimationFrame(function () {
            morePanel.classList.add("is-open");
          });
        } else {
          morePanel.classList.remove("is-open");
          setTimeout(function () {
            if (moreBtn.getAttribute("aria-expanded") !== "true") {
              morePanel.hidden = true;
            }
          }, prefersReducedMotion() ? 0 : 200);
        }
      });
    }

    if (finderLocBtn && finderLocInput) {
      finderLocBtn.addEventListener("click", function () {
        resolveAndApplyLocation(finderLocInput.value);
      });
      finderLocInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          resolveAndApplyLocation(finderLocInput.value);
        }
      });
    }

    if (gpsBtn) {
      gpsBtn.addEventListener("click", function () {
        triggerGpsDetection({ silentOnDenied: false });
      });
    }

    if (navigator.permissions && typeof navigator.permissions.query === "function") {
      navigator.permissions.query({ name: "geolocation" }).then(function (perm) {
        if (perm && perm.state === "granted") {
          triggerGpsDetection({ silentOnDenied: true });
        }
      }).catch(function () {});
    }

    document.querySelectorAll("[data-hospital-filter]").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        const nextFilter = tabBtn.getAttribute("data-hospital-filter") === "eligible" ? "eligible" : "all";
        state.hospitalFilter = nextFilter;
        document.querySelectorAll("[data-hospital-filter]").forEach(function (btn) {
          const active = btn.getAttribute("data-hospital-filter") === nextFilter;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", String(active));
        });
        renderHospitals(state.lastHospitals);
      });
    });

    selectCondition("heart");
  }

  document.addEventListener("DOMContentLoaded", function () {
    initPreloader();
    initNavigationAndScroll();
    initHeroSlider();
    initHowItWorksTabs();
    initScrollRevealAndCounters();
    initAcceptancePopupAndTab();
    initHospitalDetailsModal();
    initFinder();
  });
})();
