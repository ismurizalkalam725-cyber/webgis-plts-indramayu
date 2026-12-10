// WebGIS Kesesuaian Lokasi PLTS Kabupaten Indramayu
// Data utama: hasil kesesuaian + batas kecamatan. Data pendukung: tutupan lahan, LST, iklim (curah hujan & radiasi).
// Semua GeoJSON sudah dalam WGS84 (EPSG:4326).

const DATA_URL = {
  admin: "data/batas_administrasi.geojson",
  suitability: "data/hasil_kesesuaian_plts.geojson",
  landcover: "data/tutupan_lahan.geojson",
  lst: "data/lst.geojson",
  climate: "data/iklim.geojson"
};

const CLASS_COLORS = {
  "Sangat Layak": "#e31a1c",
  "Layak": "#ff7f00",
  "Cukup Layak": "#70e627",
  "Tidak Layak": "#457428"
};

const CLASS_ORDER = ["Sangat Layak", "Layak", "Cukup Layak", "Tidak Layak"];

const map = L.map("map", { zoomControl: false, preferCanvas: true });
// Layer pendukung digambar di bawah layer kesesuaian.
map.createPane("support");
map.getPane("support").style.zIndex = 350;
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

const imagery = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 19, attribution: "Tiles &copy; Esri" }
);

let adminLayer = null;
const adminLabels = L.layerGroup();
let suitabilityLayer = null;
let allSuitabilityFeatures = [];
let adminFeatures = [];
let filteredLayer = null;
let fullBounds = null;

function getClassColor(name) {
  return CLASS_COLORS[name] || "#8b969c";
}

function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function escapeHTML(value) {
  return String(value ?? "-").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function suitabilityStyle(feature) {
  const category = feature.properties?.Keterangan;
  return {
    color: "#ffffff",
    weight: 0.55,
    opacity: 0.85,
    fillColor: getClassColor(category),
    fillOpacity: 0.78
  };
}

function highlightFeature(event) {
  const layer = event.target;
  layer.setStyle({ weight: 2, color: "#17394b", fillOpacity: 0.92 });
  if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) layer.bringToFront();
}

function resetHighlight(event) {
  if (filteredLayer) filteredLayer.resetStyle(event.target);
}

function makePopup(properties) {
  const p = properties || {};
  const category = p.Keterangan || "Tidak tersedia";
  const color = getClassColor(category);
  return `
    <div class="popup-title">${escapeHTML(p.NAMOBJ || "Area hasil analisis")}</div>
    <div class="popup-line"><span>Kecamatan</span><strong>${escapeHTML(p.WADMKC || p.NAMOBJ || "-")}</strong></div>
    <div class="popup-line"><span>Kelas kesesuaian</span><strong>${escapeHTML(category)}</strong></div>
    <div class="popup-line"><span>Grid code</span><strong>${escapeHTML(p.gridcode ?? "-")}</strong></div>
    <span class="popup-chip" style="background:${color}">${escapeHTML(category)}</span>
  `;
}

function onEachSuitabilityFeature(feature, layer) {
  layer.bindPopup(makePopup(feature.properties), { maxWidth: 260 });
  layer.on({ mouseover: highlightFeature, mouseout: resetHighlight });
}

function updateStats(features) {
  const counts = Object.fromEntries(CLASS_ORDER.map(name => [name, 0]));
  features.forEach(feature => {
    const category = feature.properties?.Keterangan;
    if (Object.prototype.hasOwnProperty.call(counts, category)) counts[category]++;
  });

  const total = features.length;
  document.getElementById("totalCount").textContent = formatNumber(total);
  const ids = {
    "Sangat Layak": ["veryCount", "veryPct"],
    "Layak": ["fitCount", "fitPct"],
    "Cukup Layak": ["midCount", "midPct"],
    "Tidak Layak": ["noCount", "noPct"]
  };

  CLASS_ORDER.forEach(name => {
    const [countId, pctId] = ids[name];
    const count = counts[name];
    const pct = total ? (count / total * 100) : 0;
    document.getElementById(countId).textContent = formatNumber(count);
    document.getElementById(pctId).textContent = `${pct.toFixed(1).replace(".", ",")}% dari total poligon`;
  });

  const bars = document.getElementById("classBars");
  bars.innerHTML = CLASS_ORDER.map(name => {
    const count = counts[name];
    const pct = total ? count / total * 100 : 0;
    return `
      <div class="bar-row">
        <span>${name}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${getClassColor(name)}"></div></div>
        <span class="bar-number">${pct.toFixed(1).replace(".", ",")}%</span>
      </div>`;
  }).join("");
}

function renderSuitability(filterValue = "Semua") {
  if (suitabilityLayer) map.removeLayer(suitabilityLayer);

  const selected = filterValue === "Semua"
    ? allSuitabilityFeatures
    : allSuitabilityFeatures.filter(feature => feature.properties?.Keterangan === filterValue);

  filteredLayer = L.geoJSON({ type: "FeatureCollection", features: selected }, {
    style: suitabilityStyle,
    onEachFeature: onEachSuitabilityFeature
  });

  suitabilityLayer = filteredLayer;
  if (document.getElementById("suitabilityToggle").checked) suitabilityLayer.addTo(map);

  document.getElementById("visibleCount").textContent =
    `${formatNumber(selected.length)} dari ${formatNumber(allSuitabilityFeatures.length)} poligon ditampilkan`;
}

function findAdmin(name) {
  const needle = name.trim().toLocaleLowerCase("id-ID");
  if (!needle) return null;
  return adminFeatures.find(feature => {
    const p = feature.properties || {};
    return [p.WADMKC, p.NAMOBJ].some(value =>
      String(value || "").toLocaleLowerCase("id-ID") === needle
    );
  }) || adminFeatures.find(feature => {
    const p = feature.properties || {};
    return [p.WADMKC, p.NAMOBJ].some(value =>
      String(value || "").toLocaleLowerCase("id-ID").includes(needle)
    );
  });
}

function searchArea() {
  const input = document.getElementById("searchArea").value;
  const message = document.getElementById("searchMessage");
  const feature = findAdmin(input);

  if (!feature) {
    message.textContent = input.trim() ? "Kecamatan tidak ditemukan. Periksa kembali nama wilayah." : "Masukkan nama kecamatan terlebih dahulu.";
    return;
  }

  const targetLayer = L.geoJSON(feature);
  map.fitBounds(targetLayer.getBounds(), { padding: [35, 35], maxZoom: 12 });
  const name = feature.properties?.WADMKC || feature.properties?.NAMOBJ || input;
  message.textContent = `Menampilkan wilayah ${name}.`;
}

// Batas tampilan awal hanya memakai poligon daratan terbesar tiap kecamatan,
// agar pulau kecil di lepas pantai tidak membuat peta terlalu jauh di-zoom out.
function mainlandBounds(features) {
  const bounds = L.latLngBounds([]);
  features.forEach(feature => {
    const g = feature.geometry;
    if (!g) return;
    let rings = [];
    if (g.type === "Polygon") rings = [g.coordinates[0]];
    else if (g.type === "MultiPolygon") {
      const largest = g.coordinates.reduce((a, b) => (b[0].length > a[0].length ? b : a));
      rings = [largest[0]];
    }
    rings.forEach(ring => ring.forEach(([lng, lat]) => bounds.extend([lat, lng])));
  });
  return bounds;
}

// Label nama kecamatan: diletakkan di titik tengah poligon daratan terbesar.
function ringCentroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (!a) return [ring[0][1], ring[0][0]];
  return [cy / (3 * a), cx / (3 * a)];
}

function buildAdminLabels(features) {
  adminLabels.clearLayers();
  features.forEach(feature => {
    const g = feature.geometry;
    if (!g) return;
    const ring = g.type === "Polygon"
      ? g.coordinates[0]
      : g.coordinates.reduce((a, b) => (b[0].length > a[0].length ? b : a))[0];
    const name = feature.properties?.WADMKC || feature.properties?.NAMOBJ;
    if (!name) return;
    L.marker(ringCentroid(ring), {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: "kec-label", html: `<span>${escapeHTML(name)}</span>`, iconSize: [0, 0] })
    }).addTo(adminLabels);
  });
}

async function loadData() {
  const status = document.getElementById("dataStatus");
  try {
    const [adminResponse, suitabilityResponse] = await Promise.all([
      fetch(DATA_URL.admin),
      fetch(DATA_URL.suitability)
    ]);

    if (!adminResponse.ok || !suitabilityResponse.ok) {
      throw new Error("File GeoJSON tidak berhasil dibaca. Pastikan folder data berada di lokasi yang benar.");
    }

    const [adminData, suitabilityData] = await Promise.all([
      adminResponse.json(), suitabilityResponse.json()
    ]);

    adminFeatures = adminData.features || [];
    allSuitabilityFeatures = suitabilityData.features || [];

    adminLayer = L.geoJSON(adminData, {
      style: { color: "#172f3d", weight: 1.5, opacity: 0.95, fillOpacity: 0.015, fillColor: "#ffffff" },
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        const name = p.WADMKC || p.NAMOBJ || "Wilayah";
        layer.bindPopup(`<div class="popup-title">${escapeHTML(name)}</div><div class="popup-line"><span>Kabupaten</span><strong>${escapeHTML(p.WADMKK || "Indramayu")}</strong></div>`);
      }
    }).addTo(map);

    buildAdminLabels(adminFeatures);
    adminLabels.addTo(map);

    renderSuitability(document.getElementById("classFilter").value);
    updateStats(allSuitabilityFeatures);

    fullBounds = mainlandBounds(adminFeatures);
    if (fullBounds.isValid()) map.fitBounds(fullBounds, { padding: [18, 18] });
    else map.setView([-6.35, 108.25], 9);

    document.getElementById("adminToggle").checked = true;
    document.getElementById("suitabilityToggle").checked = true;
    status.textContent = `${formatNumber(adminFeatures.length)} kecamatan · ${formatNumber(allSuitabilityFeatures.length)} poligon`;
  } catch (error) {
    console.error(error);
    status.textContent = "Gagal memuat data.";
    document.getElementById("visibleCount").textContent = error.message;
    alert(`${error.message}\n\nJalankan project menggunakan Live Server di VS Code, jangan membuka index.html langsung dari File Explorer.`);
  }
}

document.getElementById("classFilter").addEventListener("change", event => {
  renderSuitability(event.target.value);
});

document.getElementById("suitabilityToggle").addEventListener("change", event => {
  if (!suitabilityLayer) return;
  if (event.target.checked) suitabilityLayer.addTo(map);
  else map.removeLayer(suitabilityLayer);
});

document.getElementById("adminToggle").addEventListener("change", event => {
  if (!adminLayer) return;
  if (event.target.checked) { adminLayer.addTo(map); adminLabels.addTo(map); }
  else { map.removeLayer(adminLayer); map.removeLayer(adminLabels); }
});

document.getElementById("searchButton").addEventListener("click", searchArea);
document.getElementById("searchArea").addEventListener("keydown", event => {
  if (event.key === "Enter") searchArea();
});

document.getElementById("resetView").addEventListener("click", () => {
  if (fullBounds?.isValid()) map.fitBounds(fullBounds, { padding: [18, 18] });
  document.getElementById("searchArea").value = "";
  document.getElementById("searchMessage").textContent = "Peta menampilkan seluruh Kabupaten Indramayu.";
  document.getElementById("classFilter").value = "Semua";
  renderSuitability("Semua");
});

document.getElementById("zoomIn").addEventListener("click", () => map.zoomIn());
document.getElementById("zoomOut").addEventListener("click", () => map.zoomOut());

// Pilihan basemap melalui kontrol layer bawaan Leaflet.
L.control.layers(
  { "OpenStreetMap": osm, "Citra Satelit": imagery },
  {},
  { position: "topright", collapsed: true }
).addTo(map);


// ===================== DATA PENDUKUNG =====================
const LANDCOVER_COLORS = {
  "Sawah": "#8fd16f",
  "Tegalan/Ladang": "#e3c76b",
  "Padang Rumput, Alang-alang, Sabana": "#b9dc8c",
  "Semak Belukar": "#4f8a5b"
};
const LST_COLORS = { "25-30": "#ffe08a", "30-35": "#f6a85a", "35-40": "#e4673f", "40-45": "#9c2a2a" };
const RAIN_BINS = [
  { max: 1900, label: "< 1.900 mm", color: "#d3e8f6" },
  { max: 2050, label: "1.900 – 2.050 mm", color: "#9fcdea" },
  { max: 2250, label: "2.050 – 2.250 mm", color: "#5ea6d6" },
  { max: Infinity, label: "> 2.250 mm", color: "#2a6fb0" }
];
const RAD_COLORS = {
  "<= 5.01 kWh/m2/hari": "#ffe9a8",
  "5.09 - 5.18 kWh/m2/hari": "#f9b856",
  "5.18 - 5.24 kWh/m2/hari": "#e0741f"
};
const RAD_LABELS = {
  "<= 5.01 kWh/m2/hari": "Moderat (≤ 5,01)",
  "5.09 - 5.18 kWh/m2/hari": "Tinggi (5,09 – 5,18)",
  "5.18 - 5.24 kWh/m2/hari": "Sangat tinggi (5,18 – 5,24)"
};
const MONTHS = [["CH_Jan","Jan"],["CH_Feb","Feb"],["CH_Mar","Mar"],["CH_Apr","Apr"],["CH_Mei","Mei"],["CH_Jun","Jun"],
                ["CH_Jul","Jul"],["CH_Agu","Agu"],["CH_Sep","Sep"],["CH_Okt","Okt"],["CH_Nov","Nov"],["CH_Des","Des"]];

const supportData = { landcover: null, lst: null, climate: null };
const supportLayers = { landcover: null, lst: null, climate: null };

function rainColor(v) { return (RAIN_BINS.find(b => v < b.max) || RAIN_BINS[RAIN_BINS.length - 1]).color; }
function fmtDec(v, d = 0) { return new Intl.NumberFormat("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v); }

function supportStyle(fillColor) {
  return { pane: "support", color: "#ffffff", weight: 0.4, opacity: 0.7, fillColor, fillOpacity: 0.72 };
}

function landcoverStyle(f) { return supportStyle(LANDCOVER_COLORS[f.properties?.PENUTUP_LA] || "#9aa6ac"); }
function lstStyle(f) { return supportStyle(LST_COLORS[f.properties?.Keterangan] || "#9aa6ac"); }
function climateStyle(f) {
  const p = f.properties || {};
  const mode = document.getElementById("climateMode").value;
  let color = "#9aa6ac";
  if (mode === "rain") color = rainColor(p.Total_mm);
  else if (mode === "rad") color = RAD_COLORS[p.Radiasi] || "#9aa6ac";
  else color = getClassColor(p.Keterang_2);
  return { ...supportStyle(color), weight: 0.8, color: "#ffffff", fillOpacity: 0.75 };
}

function popupRow(label, value) {
  return `<div class="popup-line"><span>${label}</span><strong>${escapeHTML(value)}</strong></div>`;
}

function landcoverPopup(p) {
  const ha = (Number(p.Shape_Area) || 0) / 10000;
  return `<div class="popup-title">Tutupan Lahan</div>` +
    popupRow("Jenis tutupan", p.PENUTUP_LA) +
    popupRow("Luas poligon", `${fmtDec(ha, 1)} ha`) +
    popupRow("Sumber", p.SUMBER);
}

function lstPopup(p) {
  const ha = (Number(p.Shape_Area) || 0) / 10000;
  return `<div class="popup-title">Suhu Permukaan (LST)</div>` +
    popupRow("Rentang suhu", `${String(p.Keterangan).replace("-", " – ")} °C`) +
    popupRow("Luas poligon", `${fmtDec(ha, 1)} ha`);
}

function climatePopup(p) {
  const values = MONTHS.map(([k]) => Number(p[k]) || 0);
  const maxV = Math.max(...values, 1);
  const bars = values.map(v => `<div class="m" title="${fmtDec(v, 1)} mm"><i style="height:${(v / maxV * 100).toFixed(0)}%"></i></div>`).join("");
  const labels = MONTHS.map(([, l]) => `<span>${l}</span>`).join("");
  return `<div class="popup-title">${escapeHTML(p.WADMKC || p.NAMOBJ)}</div>` +
    popupRow("Curah hujan tahunan", `${fmtDec(p.Total_mm, 1)} mm`) +
    popupRow("Radiasi matahari", `${RAD_LABELS[p.Radiasi] || p.Radiasi} kWh/m²/hari`) +
    popupRow("Kelas iklim", p.Keterang_2) +
    `<div class="month-chart">${bars}</div><div class="month-labels">${labels}</div>`;
}

function buildSupportLayer(key) {
  const data = supportData[key];
  if (!data) return null;
  const cfg = {
    landcover: { style: landcoverStyle, popup: landcoverPopup },
    lst: { style: lstStyle, popup: lstPopup },
    climate: { style: climateStyle, popup: climatePopup }
  }[key];
  return L.geoJSON(data, {
    style: cfg.style,
    onEachFeature: (feature, layer) => layer.bindPopup(() => cfg.popup(feature.properties || {}), { maxWidth: 280 })
  });
}

function areaShares(features, keyFn, order) {
  const sums = {};
  features.forEach(f => {
    const k = keyFn(f.properties || {});
    sums[k] = (sums[k] || 0) + (Number(f.properties?.Shape_Area) || 0);
  });
  const total = Object.values(sums).reduce((a, b) => a + b, 0) || 1;
  return (order || Object.keys(sums)).map(k => ({ name: k, area: sums[k] || 0, pct: (sums[k] || 0) / total * 100 }));
}

function renderBars(containerId, rows, colorFn, labelFn = x => x) {
  document.getElementById(containerId).innerHTML = rows.map(r => `
    <div class="bar-row">
      <span>${escapeHTML(labelFn(r.name))}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${r.pct}%;background:${colorFn(r.name)}"></div></div>
      <span class="bar-number">${fmtDec(r.pct, 1)}%</span>
    </div>`).join("");
}

function renderSupportStats() {
  if (supportData.landcover) {
    const feats = supportData.landcover.features;
    const rows = areaShares(feats, p => p.PENUTUP_LA).sort((a, b) => b.pct - a.pct);
    renderBars("landcoverBars", rows, n => LANDCOVER_COLORS[n] || "#9aa6ac", n => n.replace(", Alang-alang, Sabana", ""));
    const src = feats[0]?.properties?.SUMBER;
    document.getElementById("landcoverSource").textContent = src ? `Sumber: ${src}` : "";
  }
  if (supportData.lst) {
    const rows = areaShares(supportData.lst.features, p => p.Keterangan, Object.keys(LST_COLORS));
    renderBars("lstBars", rows, n => LST_COLORS[n], n => `${n.replace("-", " – ")} °C`);
  }
  if (supportData.climate) {
    const byKec = {};
    supportData.climate.features.forEach(f => { const p = f.properties; byKec[p.WADMKC || p.NAMOBJ] = p.Total_mm; });
    const sorted = Object.entries(byKec).sort((a, b) => b[1] - a[1]);
    const rowHTML = list => list.map(([n, v]) => `<div class="row"><span>${escapeHTML(n)}</span><strong>${fmtDec(v, 0)} mm</strong></div>`).join("");
    document.getElementById("rainRank").innerHTML =
      `<div><h4>Tertinggi</h4>${rowHTML(sorted.slice(0, 3))}</div><div><h4>Terendah</h4>${rowHTML(sorted.slice(-3).reverse())}</div>`;
  }
}

function legendBlock(title, items) {
  return `<div><div class="legend-title">${title}</div><div class="legend-list">${items.map(([color, label]) =>
    `<div><span class="legend-box" style="background:${color}"></span><span>${label}</span></div>`).join("")}</div></div>`;
}

function renderSupportLegend() {
  const blocks = [];
  if (document.getElementById("landcoverToggle").checked)
    blocks.push(legendBlock("Tutupan lahan", Object.entries(LANDCOVER_COLORS).map(([n, c]) => [c, n.replace(", Alang-alang, Sabana", "")])));
  if (document.getElementById("lstToggle").checked)
    blocks.push(legendBlock("Suhu permukaan (°C)", Object.entries(LST_COLORS).map(([n, c]) => [c, n.replace("-", " – ")])));
  if (document.getElementById("climateToggle").checked) {
    const mode = document.getElementById("climateMode").value;
    if (mode === "rain") blocks.push(legendBlock("Curah hujan tahunan", RAIN_BINS.map(b => [b.color, b.label])));
    else if (mode === "rad") blocks.push(legendBlock("Radiasi (kWh/m²/hari)", Object.entries(RAD_COLORS).map(([n, c]) => [c, RAD_LABELS[n]])));
    else blocks.push(legendBlock("Kelas iklim", CLASS_ORDER.map(n => [getClassColor(n), n])));
  }
  document.getElementById("supportLegend").innerHTML = blocks.join("");
}

function setSupportLayer(key, visible) {
  if (visible) {
    if (!supportLayers[key]) supportLayers[key] = buildSupportLayer(key);
    if (supportLayers[key]) supportLayers[key].addTo(map);
  } else if (supportLayers[key]) {
    map.removeLayer(supportLayers[key]);
  }
  renderSupportLegend();
}

async function loadSupportData() {
  const keys = ["landcover", "lst", "climate"];
  await Promise.all(keys.map(async key => {
    try {
      const response = await fetch(DATA_URL[key]);
      if (!response.ok) throw new Error(key);
      supportData[key] = await response.json();
    } catch (error) {
      console.warn("Data pendukung gagal dimuat:", key, error);
    }
  }));
  renderSupportStats();
  // Jika pengguna sudah mengaktifkan layer sebelum data selesai dimuat.
  [["landcover", "landcoverToggle"], ["lst", "lstToggle"], ["climate", "climateToggle"]].forEach(([key, id]) => {
    if (document.getElementById(id).checked) setSupportLayer(key, true);
  });
}

[["landcover", "landcoverToggle"], ["lst", "lstToggle"], ["climate", "climateToggle"]].forEach(([key, id]) => {
  document.getElementById(id).addEventListener("change", event => {
    if (key === "climate") document.getElementById("climateModeWrap").hidden = !event.target.checked;
    setSupportLayer(key, event.target.checked);
  });
});

document.getElementById("climateMode").addEventListener("change", () => {
  if (supportLayers.climate) supportLayers.climate.setStyle(climateStyle);
  renderSupportLegend();
});

loadData();
loadSupportData();
