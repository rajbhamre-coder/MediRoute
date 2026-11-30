/**
 * MediRoute Amazon Location Service Map Controller
 * Uses MapLibre GL JS with AWS Amazon Location Maps V2 API
 * Region: ap-southeast-2 (Sydney)
 */
(function (global) {
  "use strict";

  let mapInstance = null;
  let patientMarker = null;
  let ambulanceMarker = null;
  let hospitalMarkers = [];
  let routeSourceAdded = false;

  const DEFAULT_CENTER = [73.8567, 18.5204]; // Pune Central [lon, lat]
  const DEFAULT_ZOOM = 12;

  function initMap() {
    const container = document.getElementById("aws-live-map");
    if (!container) return;

    if (typeof maplibregl === "undefined") {
      console.warn("MapLibre GL is not loaded yet.");
      return;
    }

    if (mapInstance) {
      mapInstance.resize();
      return;
    }

    const config = typeof AWS_LOCATION_CONFIG !== "undefined" ? AWS_LOCATION_CONFIG : {
      region: "ap-southeast-2",
      apiKey: "",
      style: "Standard"
    };

    if (!config.apiKey) {
      console.warn("Amazon Location Service API key is missing.");
      container.innerHTML = '<div style="padding:20px; text-align:center; color:#94a3b8;">Amazon Location Service API key not configured.</div>';
      return;
    }

    const styleUrl = `https://maps.geo.${config.region}.amazonaws.com/v2/styles/${config.style}/descriptor?key=${config.apiKey}`;

    try {
      mapInstance = new maplibregl.Map({
        container: "aws-live-map",
        style: styleUrl,
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        attributionControl: false
      });

      mapInstance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
      mapInstance.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Amazon Location Service • AWS" }), "bottom-right");

      mapInstance.on("load", () => {
        console.log("🗺️ Amazon Location Service Map loaded successfully");
        // Place initial patient marker at default center
        updatePatientLocation(DEFAULT_CENTER[1], DEFAULT_CENTER[0], "Pune Central");

        // If hospitals were loaded before map finished loading, render them now
        if (global.__pendingHospitals && global.__pendingHospitals.length > 0) {
          updateHospitals(global.__pendingHospitals);
          global.__pendingHospitals = null;
        }
      });
    } catch (err) {
      console.error("Error initializing Amazon Location Service Map:", err);
    }
  }

  function updatePatientLocation(lat, lon, label) {
    if (!mapInstance || typeof maplibregl === "undefined") return;

    const coords = [Number(lon), Number(lat)];

    if (!patientMarker) {
      const el = document.createElement("div");
      el.className = "aws-map-patient-pin";
      el.innerHTML = `
        <div class="patient-radar-ring"></div>
        <div class="patient-radar-dot">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 25 }).setHTML(`
        <div style="font-family:inherit; padding:4px;">
          <strong style="color:#0f172a; font-size:13px;">📍 You (Patient GPS)</strong>
          <div style="font-size:11px; color:#64748b; margin-top:2px;">${label || "Live Coordinates"}</div>
          <div style="font-size:10px; color:#3b82f6; font-weight:600; margin-top:4px;">${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
        </div>
      `);

      patientMarker = new maplibregl.Marker({ element: el })
        .setLngLat(coords)
        .setPopup(popup)
        .addTo(mapInstance);
    } else {
      patientMarker.setLngLat(coords);
      const popup = patientMarker.getPopup();
      if (popup) {
        popup.setHTML(`
          <div style="font-family:inherit; padding:4px;">
            <strong style="color:#0f172a; font-size:13px;">📍 You (Patient GPS)</strong>
            <div style="font-size:11px; color:#64748b; margin-top:2px;">${label || "Live Coordinates"}</div>
            <div style="font-size:10px; color:#3b82f6; font-weight:600; margin-top:4px;">${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
          </div>
        `);
      }
    }

    mapInstance.flyTo({
      center: coords,
      zoom: 13,
      essential: true,
      duration: 1200
    });
  }

  function updateHospitals(hospitals) {
    if (!mapInstance || !mapInstance.isStyleLoaded()) {
      global.__pendingHospitals = hospitals;
      return;
    }

    // Clear old markers
    hospitalMarkers.forEach(m => m.remove());
    hospitalMarkers = [];

    if (!Array.isArray(hospitals) || hospitals.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();
    if (patientMarker) {
      bounds.extend(patientMarker.getLngLat());
    }

    hospitals.forEach(h => {
      if (!h.lat || !h.lon) return;

      const coords = [Number(h.lon), Number(h.lat)];
      bounds.extend(coords);

      const el = document.createElement("div");
      el.className = `aws-map-hospital-pin ${h.eligible ? "is-eligible" : "is-ineligible"}`;
      el.innerHTML = `
        <div class="hospital-pin-icon">
          ${h.eligible ? "🏥" : "⚠️"}
        </div>
        <div class="hospital-pin-badge">${h.km ? h.km + "km" : ""}</div>
      `;

      const reasonsHtml = (!h.eligible && Array.isArray(h.reasons) && h.reasons.length > 0)
        ? `<div style="color:#ef4444; font-size:11px; margin-top:4px; font-weight:600;">⚠️ ${h.reasons[0]}</div>`
        : "";

      const popupHtml = `
        <div style="font-family:inherit; min-width:200px; padding:6px;">
          <div style="font-size:11px; font-weight:700; color:${h.eligible ? '#10b981' : '#f59e0b'}; text-transform:uppercase; letter-spacing:0.5px;">
            ${h.eligible ? '● Eligible & Ready' : '● Divert Advised'}
          </div>
          <h4 style="margin:4px 0 2px; font-size:14px; font-weight:700; color:#0f172a;">${h.name}</h4>
          <div style="font-size:11px; color:#64748b;">${h.category || "Hospital"} • ${h.km || "?"} km (~${h.etaMin || "?"} min)</div>
          
          <div style="margin:6px 0; padding:6px; background:#f8fafc; border-radius:6px; font-size:11px; color:#334155; border:1px solid #e2e8f0;">
            <div><strong>Doctor:</strong> ${h.doctorOnDuty || "On Duty"}</div>
            <div><strong>Cath Lab:</strong> ${h.cathLab || "N/A"}</div>
            <div><strong>Beds Free:</strong> ${h.bedsFree !== undefined ? h.bedsFree : "Available"}</div>
          </div>
          ${reasonsHtml}
          ${h.eligible ? `
            <button type="button" class="btn btn-sm btn-primary" style="width:100%; margin-top:8px; font-size:11px; padding:6px 10px; cursor:pointer;" onclick="window.MediRouteMap.onSelectHospital('${h.hospitalId}')">
              Select &amp; Alert This Hospital
            </button>
          ` : ''}
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 25, maxWidth: "260px" }).setHTML(popupHtml);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(coords)
        .setPopup(popup)
        .addTo(mapInstance);

      hospitalMarkers.push(marker);
    });

    if (!bounds.isEmpty()) {
      mapInstance.fitBounds(bounds, { padding: 45, maxZoom: 14, duration: 1000 });
    }
  }

  function dispatchAmbulanceOnMap(ambData, patientLat, patientLon, hospital) {
    if (!mapInstance || typeof maplibregl === "undefined") return;

    const patientCoords = [Number(patientLon), Number(patientLat)];
    const hospCoords = hospital && hospital.lon && hospital.lat
      ? [Number(hospital.lon), Number(hospital.lat)]
      : [patientCoords[0] + 0.015, patientCoords[1] + 0.015];

    // Remove existing ambulance marker if any
    if (ambulanceMarker) {
      ambulanceMarker.remove();
    }

    const ambEl = document.createElement("div");
    ambEl.className = "aws-map-ambulance-pin";
    ambEl.innerHTML = `
      <div class="ambulance-pulse"></div>
      <div class="ambulance-icon-box">🚑</div>
    `;

    const popup = new maplibregl.Popup({ offset: 20 }).setHTML(`
      <div style="font-family:inherit; padding:4px;">
        <strong style="color:#0f172a; font-size:13px;">🚑 Ambulance Dispatched</strong>
        <div style="font-size:11px; color:#10b981; font-weight:700;">${ambData.operator || ambData.type || "ALS Unit"}</div>
        <div style="font-size:11px; color:#64748b; margin-top:2px;">ETA: ~${ambData.etaMin || 3} mins</div>
      </div>
    `);

    // Place ambulance near the hospital initially
    ambulanceMarker = new maplibregl.Marker({ element: ambEl })
      .setLngLat(hospCoords)
      .setPopup(popup)
      .addTo(mapInstance);

    // Draw route line
    const routeId = "ambulance-route-line";
    if (mapInstance.getSource(routeId)) {
      mapInstance.getSource(routeId).setData({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [hospCoords, patientCoords]
        }
      });
    } else {
      mapInstance.addSource(routeId, {
        type: "geojson",
        data: {
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: [hospCoords, patientCoords]
          }
        }
      });

      mapInstance.addLayer({
        id: routeId,
        type: "line",
        source: routeId,
        layout: {
          "line-join": "round",
          "line-cap": "round"
        },
        paint: {
          "line-color": "#2563eb",
          "line-width": 4,
          "line-dasharray": [2, 2]
        }
      });
    }

    // Animate ambulance halfway towards patient smoothly
    const midPoint = [
      (hospCoords[0] + patientCoords[0]) / 2,
      (hospCoords[1] + patientCoords[1]) / 2
    ];
    setTimeout(() => {
      if (ambulanceMarker) {
        ambulanceMarker.setLngLat(midPoint);
      }
    }, 2500);

    // Fit map to view hospital, ambulance, and patient
    const bounds = new maplibregl.LngLatBounds();
    bounds.extend(hospCoords);
    bounds.extend(patientCoords);
    mapInstance.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 1200 });
  }

  function onSelectHospital(hospitalId) {
    const cardBtn = document.querySelector(`[data-alert-hospital="${hospitalId}"]`);
    if (cardBtn) {
      cardBtn.click();
    }
  }

  global.MediRouteMap = {
    initMap,
    updatePatientLocation,
    updateHospitals,
    dispatchAmbulanceOnMap,
    onSelectHospital
  };

})(window);
