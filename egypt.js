/* =========================================================================
   FARYS — Full-Scale Egypt Open World Engine (1,060 km × 1,195 km)
   Floating-origin streaming terrain, 27 real governorates, real GPS
   highways, gas stations (refueling), security checkpoints (animated
   gates + strobe beacons), iconic Egyptian landmarks, Nile & coasts.
   ========================================================================= */
(function () {
  "use strict";

  const T = window.THREE;
  if (!T) {
    console.error("EgyptMap requires THREE.js loaded first.");
    return;
  }

  // Real-world equirectangular projection centered on Egypt (27.0°N, 30.8°E)
  // Span: lat 22.0°..31.65° (~1,072 km N-S), lon 24.7°..36.9° (~1,195 km E-W)
  const LAT0 = 27.0;
  const LON0 = 30.8;
  const M_PER_LAT = 111120;
  const M_PER_LON = 98000;
  const WORLD_MIN_X = -610000;
  const WORLD_MAX_X = 610000;
  const WORLD_MIN_Z = -540000;
  const WORLD_MAX_Z = 560000;

  function latLonToWorld(lat, lon) {
    return {
      x: (lon - LON0) * M_PER_LON,
      z: -(lat - LAT0) * M_PER_LAT, // -Z = North, +Z = South
    };
  }

  function worldToLatLon(wx, wz) {
    return {
      lat: LAT0 - wz / M_PER_LAT,
      lon: LON0 + wx / M_PER_LON,
    };
  }

  // Deterministic PRNG
  function hash2(x, z) {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function vnoise(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  // All 27 Governorates of Egypt with authentic GPS positions
  const GOV_RAW = [
    { id: "cairo", name: "القاهرة", capital: "القاهرة", lat: 30.044, lon: 31.236, type: "capital", size: 3, landmark: "tower" },
    { id: "giza", name: "الجيزة", capital: "الجيزة", lat: 29.979, lon: 31.134, type: "capital", size: 3, landmark: "pyramids" },
    { id: "alex", name: "الإسكندرية", capital: "الإسكندرية", lat: 31.200, lon: 29.919, type: "coastal", size: 3, landmark: "biblio" },
    { id: "portsaid", name: "بورسعيد", capital: "بورسعيد", lat: 31.265, lon: 32.302, type: "coastal", size: 2 },
    { id: "ismailia", name: "الإسماعيلية", capital: "الإسماعيلية", lat: 30.596, lon: 32.271, type: "delta", size: 2 },
    { id: "suez", name: "السويس", capital: "السويس", lat: 29.967, lon: 32.550, type: "redsea", size: 2 },
    { id: "damietta", name: "دمياط", capital: "دمياط", lat: 31.418, lon: 31.814, type: "coastal", size: 2 },
    { id: "dakahlia", name: "الدقهلية", capital: "المنصورة", lat: 31.041, lon: 31.378, type: "delta", size: 2 },
    { id: "sharqia", name: "الشرقية", capital: "الزقازيق", lat: 30.588, lon: 31.502, type: "delta", size: 2 },
    { id: "qalyubia", name: "القليوبية", capital: "بنها", lat: 30.466, lon: 31.184, type: "delta", size: 2 },
    { id: "gharbia", name: "الغربية", capital: "طنطا", lat: 30.786, lon: 31.000, type: "delta", size: 2 },
    { id: "monufia", name: "المنوفية", capital: "شبين الكوم", lat: 30.552, lon: 31.009, type: "delta", size: 2 },
    { id: "kafr", name: "كفر الشيخ", capital: "كفر الشيخ", lat: 31.111, lon: 30.940, type: "delta", size: 1 },
    { id: "beheira", name: "البحيرة", capital: "دمنهور", lat: 31.034, lon: 30.469, type: "delta", size: 2 },
    { id: "matrouh", name: "مطروح", capital: "مرسى مطروح", lat: 31.354, lon: 27.237, type: "coastal", size: 2 },
    { id: "nsinai", name: "شمال سيناء", capital: "العريش", lat: 31.132, lon: 33.803, type: "sinai", size: 1 },
    { id: "ssinai", name: "جنوب سيناء", capital: "شرم الشيخ", lat: 27.916, lon: 34.330, type: "sinai", size: 2 },
    { id: "fayoum", name: "الفيوم", capital: "الفيوم", lat: 29.308, lon: 30.843, type: "delta", size: 2 },
    { id: "benisuef", name: "بني سويف", capital: "بني سويف", lat: 29.066, lon: 31.100, type: "upper", size: 2 },
    { id: "minya", name: "المنيا", capital: "المنيا", lat: 28.109, lon: 30.750, type: "upper", size: 2 },
    { id: "asyut", name: "أسيوط", capital: "أسيوط", lat: 27.181, lon: 31.184, type: "upper", size: 2 },
    { id: "sohag", name: "سوهاج", capital: "سوهاج", lat: 26.557, lon: 31.695, type: "upper", size: 2 },
    { id: "qena", name: "قنا", capital: "قنا", lat: 26.155, lon: 32.716, type: "upper", size: 2 },
    { id: "luxor", name: "الأقصر", capital: "الأقصر", lat: 25.687, lon: 32.640, type: "upper", size: 2, landmark: "temple" },
    { id: "aswan", name: "أسوان", capital: "أسوان", lat: 24.089, lon: 32.899, type: "upper", size: 2, landmark: "highdam" },
    { id: "redsea", name: "البحر الأحمر", capital: "الغردقة", lat: 27.258, lon: 33.812, type: "redsea", size: 2 },
    { id: "newvalley", name: "الوادي الجديد", capital: "الخارجة", lat: 25.439, lon: 30.559, type: "desert", size: 1 },
  ];

  const GOVERNORATES = GOV_RAW.map((g) => {
    const p = latLonToWorld(g.lat, g.lon);
    return { ...g, x: p.x, z: p.z };
  });
  const GOV_BY_ID = Object.fromEntries(GOVERNORATES.map((g) => [g.id, g]));

  // Egypt border outline polygon (lat, lon) for accurate radar & full map
  const EGYPT_BORDER_LL = [
    [31.58, 25.15], [31.55, 27.0], [31.18, 28.6], [31.22, 29.95], [31.52, 30.9],
    [31.50, 31.85], [31.28, 32.35], [31.15, 33.8], [31.32, 34.22], [29.48, 34.9],
    [28.5, 34.5], [27.85, 34.3], [27.7, 33.6], [27.15, 33.85], [26.0, 34.3],
    [24.5, 35.15], [22.0, 36.85], [22.0, 25.0], [29.2, 25.0], [31.58, 25.15],
  ];
  const EGYPT_BORDER = EGYPT_BORDER_LL.map(([lat, lon]) => latLonToWorld(lat, lon));

  // Simplified Nile River centerline (South -> Cairo -> Delta split)
  const NILE_LL = [
    [22.2, 31.6], [23.2, 32.8], [24.08, 32.87], [24.98, 32.88], [25.69, 32.63],
    [26.15, 32.70], [26.55, 31.71], [27.18, 31.19], [28.11, 30.76], [29.06, 31.11],
    [29.98, 31.20], [30.18, 31.15], [30.65, 31.02], [31.08, 30.50], [31.42, 30.40],
  ];
  const NILE_PTS = NILE_LL.map(([lat, lon]) => latLonToWorld(lat, lon));

  // Real Egyptian highway corridors connecting ALL 27 governorates
  const HIGHWAY_LINKS = [
    // Cairo–Alexandria Desert & Delta routes
    ["cairo", "giza"],
    ["giza", "beheira"],
    ["beheira", "alex"],
    ["cairo", "qalyubia"],
    ["qalyubia", "monufia"],
    ["monufia", "gharbia"],
    ["gharbia", "kafr"],
    ["gharbia", "dakahlia"],
    ["dakahlia", "damietta"],
    ["qalyubia", "sharqia"],
    ["sharqia", "ismailia"],
    ["ismailia", "portsaid"],
    ["damietta", "portsaid"],
    // International Coastal Highway
    ["matrouh", "alex"],
    ["alex", "kafr"],
    ["kafr", "damietta"],
    ["portsaid", "nsinai"],
    // Canal & Sinai & Red Sea
    ["cairo", "ismailia"],
    ["cairo", "suez"],
    ["ismailia", "suez"],
    ["suez", "ssinai"],
    ["nsinai", "ssinai"],
    ["suez", "redsea"],
    ["redsea", "qena"],
    // Upper Egypt Nile / Desert Corridor (Cairo -> Aswan)
    ["giza", "fayoum"],
    ["fayoum", "benisuef"],
    ["giza", "benisuef"],
    ["benisuef", "minya"],
    ["minya", "asyut"],
    ["asyut", "sohag"],
    ["sohag", "qena"],
    ["qena", "luxor"],
    ["luxor", "aswan"],
    // Western Desert Oasis Highway
    ["asyut", "newvalley"],
    ["newvalley", "luxor"],
  ];

  // Build straight highway segments + spawn gas stations & checkpoints deterministically
  const ROAD_SEGMENTS = [];
  const GAS_STATIONS = [];
  const CHECKPOINTS = [];

  HIGHWAY_LINKS.forEach(([idA, idB], linkIdx) => {
    const a = GOV_BY_ID[idA];
    const b = GOV_BY_ID[idB];
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const yaw = Math.atan2(ux, uz);
    ROAD_SEGMENTS.push({ idA, idB, ax: a.x, az: a.z, bx: b.x, bz: b.z, ux, uz, nx, nz, len, yaw });

    // Place a Gas Station near the start side (14%) and midpoint if highway is very long (> 110 km)
    const gsPositions = len > 110000 ? [0.12, 0.50, 0.88] : [0.28];
    gsPositions.forEach((t, j) => {
      const gx = a.x + dx * t + nx * 21;
      const gz = a.z + dz * t + nz * 21;
      GAS_STATIONS.push({
        id: `gs_${linkIdx}_${j}`,
        x: gx,
        z: gz,
        roadX: a.x + dx * t,
        roadZ: a.z + dz * t,
        yaw,
        nx,
        nz,
        nearGov: t < 0.5 ? a.name : b.name,
      });
    });

    // Place a Security Checkpoint across the highway near borders / major entrances
    const cpT = len > 140000 ? 0.36 : 0.56;
    CHECKPOINTS.push({
      id: `cp_${linkIdx}`,
      x: a.x + dx * cpT,
      z: a.z + dz * cpT,
      ux,
      uz,
      nx,
      nz,
      yaw,
      label: `كمين ${b.name}`,
      govName: b.name,
      passedCooldown: 0,
      gateAngle: 0,
    });
  });

  // Also add an iconic Gas Station & Checkpoint right on the starting road (Giza Pyramids Boulevard!)
  // so players immediately experience the realistic highway, pyramids, gas station & checkpoint within 200 m!
  const giza = GOV_BY_ID.giza;
  const cairo = GOV_BY_ID.cairo;
  const startRoadDir = { x: cairo.x - giza.x, z: cairo.z - giza.z };
  const sLen = Math.hypot(startRoadDir.x, startRoadDir.z) || 1;
  const sUx = startRoadDir.x / sLen;
  const sUz = startRoadDir.z / sLen;
  const sNx = -sUz;
  const sNz = sUx;
  const sYaw = Math.atan2(sUx, sUz);

  GAS_STATIONS.unshift({
    id: "gs_giza_hero",
    x: giza.x + sUx * 260 + sNx * 22,
    z: giza.z + sUz * 260 + sNz * 22,
    roadX: giza.x + sUx * 260,
    roadZ: giza.z + sUz * 260,
    yaw: sYaw,
    nx: sNx,
    nz: sNz,
    nearGov: "الجيزة — طريق الأهرام",
  });
  CHECKPOINTS.unshift({
    id: "cp_giza_hero",
    x: giza.x + sUx * 560,
    z: giza.z + sUz * 560,
    ux: sUx,
    uz: sUz,
    nx: sNx,
    nz: sNz,
    yaw: sYaw,
    label: "كمين الجيزة — المحور",
    govName: "الجيزة",
    passedCooldown: 0,
    gateAngle: 0,
  });

  // Fast closest distance to road segment network
  function nearestRoadDist(wx, wz) {
    let bestD = 1e9;
    let bestSeg = null;
    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const s = ROAD_SEGMENTS[i];
      const apx = wx - s.ax;
      const apz = wz - s.az;
      let t = apx * s.ux + apz * s.uz;
      if (t < 0) t = 0;
      else if (t > s.len) t = s.len;
      const px = s.ax + s.ux * t;
      const pz = s.az + s.uz * t;
      const d = Math.hypot(wx - px, wz - pz);
      if (d < bestD) {
        bestD = d;
        bestSeg = s;
      }
    }
    return { dist: bestD, seg: bestSeg };
  }

  function nearestNileDist(wx, wz) {
    let best = 1e9;
    for (let i = 0; i < NILE_PTS.length - 1; i++) {
      const a = NILE_PTS[i];
      const b = NILE_PTS[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const l2 = abx * abx + abz * abz;
      let t = ((wx - a.x) * abx + (wz - a.z) * abz) / (l2 || 1);
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const d = Math.hypot(wx - (a.x + abx * t), wz - (a.z + abz * t));
      if (d < best) best = d;
    }
    return best;
  }

  function getNearestGov(wx, wz) {
    let best = GOVERNORATES[0];
    let bestD = 1e18;
    for (let i = 0; i < GOVERNORATES.length; i++) {
      const g = GOVERNORATES[i];
      const d2 = (wx - g.x) * (wx - g.x) + (wz - g.z) * (wz - g.z);
      if (d2 < bestD) {
        bestD = d2;
        best = g;
      }
    }
    return { gov: best, dist: Math.sqrt(bestD) };
  }

  // Water detection (Mediterranean North, Red Sea East, Lake Nasser South, Nile River)
  function isSeaOrLake(wx, wz) {
    const ll = worldToLatLon(wx, wz);
    if (ll.lat > 31.48 && ll.lon < 32.1) return true; // Mediterranean
    if (ll.lat > 31.32 && ll.lon >= 32.1 && ll.lon < 34.4) return true;
    // Red Sea & Gulf of Suez rough boundary
    if (ll.lon > 33.9 + (28.0 - ll.lat) * 0.42 && ll.lat < 30.0) return true;
    // Lake Nasser
    if (ll.lat < 23.92 && ll.lon > 32.1 && ll.lon < 33.1) return true;
    // Nile River channel (carved cleanly away from highway bridge decks)
    if (nearestNileDist(wx, wz) < 220 && nearestRoadDist(wx, wz).dist > 34) return true;
    return false;
  }

  // Continuous biome-aware terrain height (world meters)
  function rawTerrainHeight(wx, wz) {
    const ll = worldToLatLon(wx, wz);
    const nileD = nearestNileDist(wx, wz);

    // Flat fertile Nile Valley corridor
    if (nileD < 14000) {
      return (vnoise(wx * 0.0008, wz * 0.0008) - 0.5) * 1.4;
    }

    // Coastal plains near Mediterranean
    if (ll.lat > 30.85 && ll.lon < 32.5) {
      return (vnoise(wx * 0.0012, wz * 0.0012) - 0.5) * 2.5 + 0.4;
    }

    // Rugged Sinai & Red Sea Mountains
    const isMountain = (ll.lon > 32.7 && ll.lat < 30.4) || (ll.lon > 33.0 && ll.lat < 28.0);
    if (isMountain) {
      const m1 = vnoise(wx * 0.00045, wz * 0.00045);
      const m2 = vnoise(wx * 0.0014, wz * 0.0014);
      return m1 * m1 * 38 + m2 * 8 - 2;
    }

    // Sahara Desert undulating sand dunes
    const d1 = vnoise(wx * 0.00075, wz * 0.00075);
    const d2 = Math.sin(wx * 0.0042 + wz * 0.0021) * 0.5 + 0.5;
    return d1 * 12 + d2 * 3.8 - 2.0;
  }

  function terrainHeight(wx, wz) {
    const roadInfo = nearestRoadDist(wx, wz);
    const baseH = rawTerrainHeight(wx, wz);
    // Flatten smoothly under all highways & governorate plazas
    if (roadInfo.dist < 18) return 0.05;
    if (roadInfo.dist < 62) {
      const t = (roadInfo.dist - 18) / 44;
      const s = t * t * (3 - 2 * t);
      return 0.05 * (1 - s) + baseH * s;
    }
    // Flatten around governorate centers
    const ng = getNearestGov(wx, wz);
    if (ng.dist < 260) return 0.05;
    if (ng.dist < 420) {
      const t = (ng.dist - 260) / 160;
      const s = t * t * (3 - 2 * t);
      return 0.05 * (1 - s) + baseH * s;
    }
    return baseH;
  }

  function terrainColorHex(wx, wz, outColor) {
    const ll = worldToLatLon(wx, wz);
    const nileD = nearestNileDist(wx, wz);
    const roadD = nearestRoadDist(wx, wz).dist;
    const n = vnoise(wx * 0.003, wz * 0.003);

    if (roadD < 26) {
      // Dusty compacted road shoulder gravel
      outColor.setRGB(0.46 + n * 0.06, 0.40 + n * 0.05, 0.31 + n * 0.04);
      return;
    }
    if (nileD < 12000 || (ll.lat > 30.2 && ll.lat < 31.38 && ll.lon > 30.35 && ll.lon < 31.75)) {
      // Lush Nile Valley / Delta green farmland
      outColor.setRGB(0.18 + n * 0.12, 0.34 + n * 0.15, 0.14 + n * 0.06);
      return;
    }
    if (ll.lat > 31.05 && ll.lon < 32.0) {
      // Mediterranean North Coast pale golden-ivory sand
      outColor.setRGB(0.76 + n * 0.08, 0.70 + n * 0.07, 0.56 + n * 0.06);
      return;
    }
    if (ll.lon > 32.6 && ll.lat < 30.2) {
      // Sinai / Red Sea terracotta rocky sandstone
      outColor.setRGB(0.56 + n * 0.14, 0.36 + n * 0.09, 0.24 + n * 0.06);
      return;
    }
    // Iconic warm Sahara golden sand
    outColor.setRGB(0.72 + n * 0.12, 0.57 + n * 0.09, 0.36 + n * 0.07);
  }

  // ---------- Procedural Highway & Sign Canvas Textures ----------
  function makeHighwayTexture(maxAniso) {
    const W = 512, H = 512;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");

    g.fillStyle = "#262930";
    g.fillRect(0, 0, W, H);
    // Fine asphalt aggregate
    for (let i = 0; i < 18000; i++) {
      const v = 28 + Math.floor(Math.random() * 38);
      g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    // Tire wear strips
    [0.18, 0.38, 0.62, 0.82].forEach((lx) => {
      const gr = g.createLinearGradient(lx * W - 26, 0, lx * W + 26, 0);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(0.5, "rgba(8,10,14,0.34)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(lx * W - 26, 0, 52, H);
    });
    // White edge shoulders
    g.fillStyle = "rgba(232,236,240,0.92)";
    g.fillRect(14, 0, 8, H);
    g.fillRect(W - 22, 0, 8, H);
    // Double amber center median
    g.fillStyle = "rgba(238,180,48,0.95)";
    g.fillRect(W / 2 - 9, 0, 6, H);
    g.fillRect(W / 2 + 3, 0, 6, H);
    // Dashed lane markers
    g.fillStyle = "rgba(226,230,235,0.85)";
    for (let y = 16; y < H; y += 96) {
      g.fillRect(W * 0.25 - 3, y, 6, 46);
      g.fillRect(W * 0.75 - 3, y, 6, 46);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  const signTexCache = new Map();
  function makeSignTexture(title, sub, bg = "#0b5c34", fg = "#ffffff") {
    const key = title + "|" + (sub || "") + "|" + bg + "|" + fg;
    const cached = signTexCache.get(key);
    if (cached) return cached;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 160);
    g.strokeStyle = fg;
    g.lineWidth = 8;
    g.strokeRect(10, 10, 492, 140);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 44px Cairo,Tahoma,sans-serif";
    g.fillText(title, 256, sub ? 62 : 82);
    if (sub) {
      g.font = "700 28px Cairo,Tahoma,sans-serif";
      g.fillStyle = "#fde68a";
      g.fillText(sub, 256, 114);
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    signTexCache.set(key, tex);
    return tex;
  }

  function makeBuildingFacadeTex() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c8b498";
    g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 64 + 12;
        const y = r * 32 + 7;
        g.fillStyle = Math.random() < 0.35 ? "#ffd38c" : "#1c2d3d";
        g.fillRect(x, y, 40, 18);
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  // ---------- Runtime State ----------
  let sceneRef = null;
  let rootGroup = null;
  let terrainMesh = null;
  let waterMesh = null;
  let terrainMat = null;
  let roadMat = null;
  let buildingMat = null;
  let active = false;
  let originX = giza.x;
  let originZ = giza.z;
  let lastTerrainX = 1e12;
  let lastTerrainZ = 1e12;
  let lastStreamX = 1e12;
  let lastStreamZ = 1e12;

  const streamRoadGroup = new T.Group();
  const streamGasGroup = new T.Group();
  const streamCpGroup = new T.Group();
  const streamCityGroup = new T.Group();
  const streamLandmarkGroup = new T.Group();

  let activeGasMeshes = [];
  let activeCpMeshes = [];
  let activeColliders = []; // Local AABBs/OBBs for gas shops & checkpoint barriers
  let strobeLights = [];
  let fuel = 100; // 0..100%

  const TERRAIN_SPAN = 2800;
  const TERRAIN_SEGS = 92;

  function buildSharedGroups(scene, maxAniso) {
    sceneRef = scene;
    rootGroup = new T.Group();
    rootGroup.visible = false;
    scene.add(rootGroup);

    // Continuous streaming vertex-colored biome terrain
    const geo = new T.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI / 2);
    const colors = new Float32Array((TERRAIN_SEGS + 1) * (TERRAIN_SEGS + 1) * 3);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    terrainMat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.45,
    });
    terrainMesh = new T.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    rootGroup.add(terrainMesh);

    // Shimmering Mediterranean / Red Sea / Nile water sheet
    const waterGeo = new T.PlaneGeometry(TERRAIN_SPAN + 1200, TERRAIN_SPAN + 1200);
    waterGeo.rotateX(-Math.PI / 2);
    waterMesh = new T.Mesh(
      waterGeo,
      new T.MeshPhysicalMaterial({
        color: 0x0b3954,
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
        envMapIntensity: 1.65,
      })
    );
    waterMesh.position.y = -1.6;
    waterMesh.visible = false;
    rootGroup.add(waterMesh);

    roadMat = new T.MeshStandardMaterial({
      map: makeHighwayTexture(maxAniso),
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    buildingMat = new T.MeshStandardMaterial({
      map: makeBuildingFacadeTex(),
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.65,
    });

    rootGroup.add(streamRoadGroup, streamGasGroup, streamCpGroup, streamCityGroup, streamLandmarkGroup);
  }

  function rebuildTerrainPatch(carLocalX, carLocalZ) {
    const wxCenter = originX + carLocalX;
    const wzCenter = originZ + carLocalZ;
    lastTerrainX = wxCenter;
    lastTerrainZ = wzCenter;

    // Snap patch center to grid step so vertices never swim when moving!
    const step = TERRAIN_SPAN / TERRAIN_SEGS;
    const snapX = Math.floor(wxCenter / step) * step;
    const snapZ = Math.floor(wzCenter / step) * step;

    terrainMesh.position.set(snapX - originX, 0, snapZ - originZ);
    const pos = terrainMesh.geometry.attributes.position;
    const col = terrainMesh.geometry.attributes.color;
    const tmpCol = new T.Color();
    let hasWater = false;

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = snapX + lx;
      const wz = snapZ + lz;
      const y = isSeaOrLake(wx, wz) ? -3.4 : terrainHeight(wx, wz);
      if (y < -1.8) hasWater = true;
      pos.setY(i, y);
      terrainColorHex(wx, wz, tmpCol);
      col.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    terrainMesh.geometry.computeVertexNormals();

    waterMesh.visible = hasWater;
    waterMesh.position.set(carLocalX, -1.6, carLocalZ);
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      const ch = grp.children.pop();
      ch.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material !== roadMat && obj.material !== buildingMat && obj.material !== terrainMat) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  // Build detailed multi-part Gas Station (محطة وقود / بنزينة)
  function buildGasStationMesh(gs) {
    const g = new T.Group();
    g.position.set(gs.x - originX, 0, gs.z - originZ);
    g.rotation.y = gs.yaw;

    // Concrete forecourt slab
    const pad = new T.Mesh(
      new T.BoxGeometry(22, 0.16, 36),
      new T.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.9 })
    );
    pad.position.y = 0.08;
    pad.receiveShadow = true;
    g.add(pad);

    // Tall illuminated canopy
    const canopy = new T.Mesh(
      new T.BoxGeometry(16, 1.15, 22),
      new T.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.35, metalness: 0.25 })
    );
    canopy.position.set(0, 6.2, 0);
    canopy.castShadow = true;
    g.add(canopy);

    // Red-orange branding fascia trim around canopy
    const trim = new T.Mesh(
      new T.BoxGeometry(16.4, 0.52, 22.4),
      new T.MeshStandardMaterial({ color: 0xe03e1a, emissive: 0xff4b1f, emissiveIntensity: 0.85, roughness: 0.3 })
    );
    trim.position.set(0, 6.42, 0);
    g.add(trim);

    // Under-canopy bright LED strip panels
    const ledMat = new T.MeshBasicMaterial({ color: 0xfff5e0 });
    for (const lz of [-6, 0, 6]) {
      const p = new T.Mesh(new T.BoxGeometry(12, 0.12, 1.6), ledMat);
      p.position.set(0, 5.56, lz);
      g.add(p);
    }

    // 4 Canopy support columns
    const colMat = new T.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.6, roughness: 0.3 });
    for (const [cx, cz] of [[-6.5, -8], [6.5, -8], [-6.5, 8], [6.5, 8]]) {
      const col = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 6.1, 10), colMat);
      col.position.set(cx, 3.05, cz);
      col.castShadow = true;
      g.add(col);
    }

    // Fuel dispenser islands + pumps
    const pumpMat = new T.MeshStandardMaterial({ color: 0x20252c, roughness: 0.4, metalness: 0.5 });
    const islandMat = new T.MeshStandardMaterial({ color: 0xbac0c8, roughness: 0.85 });
    for (const px of [-3.2, 3.2]) {
      const isl = new T.Mesh(new T.BoxGeometry(1.8, 0.25, 11), islandMat);
      isl.position.set(px, 0.25, 0);
      g.add(isl);
      for (const pz of [-3.2, 3.2]) {
        const pump = new T.Mesh(new T.BoxGeometry(0.85, 2.0, 0.65), pumpMat);
        pump.position.set(px, 1.32, pz);
        pump.castShadow = true;
        g.add(pump);
        const cap = new T.Mesh(new T.BoxGeometry(0.92, 0.25, 0.72), new T.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff5a0f, emissiveIntensity: 0.5 }));
        cap.position.set(px, 2.38, pz);
        g.add(cap);
      }
    }

    // Convenience market building behind canopy
    const shop = new T.Mesh(
      new T.BoxGeometry(8, 4.4, 18),
      new T.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.82 })
    );
    shop.position.set(11.5, 2.3, 0);
    shop.castShadow = true;
    g.add(shop);

    const shopSign = new T.Mesh(
      new T.BoxGeometry(12, 1.8, 0.35),
      new T.MeshBasicMaterial({ map: makeSignTexture("محطة وقود مصر", "تزود مجاني — توقف هنا", "#c92a2a", "#fff") })
    );
    shopSign.position.set(7.4, 4.2, 0);
    shopSign.rotation.y = -Math.PI / 2;
    g.add(shopSign);

    // Tall roadside price pylon totem (visible from >1 km away!)
    const pylonPole = new T.Mesh(new T.BoxGeometry(0.9, 10.5, 2.2), new T.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.6, roughness: 0.35 }));
    pylonPole.position.set(-10.5, 5.25, -14);
    g.add(pylonPole);
    const pylonTop = new T.Mesh(
      new T.BoxGeometry(4.6, 1.85, 0.65),
      new T.MeshBasicMaterial({ map: makeSignTexture("بنزين", "24 ساعة", "#d9480f", "#fff") })
    );
    pylonTop.position.set(-10.5, 11.2, -14);
    g.add(pylonTop);

    return g;
  }

  // Build detailed Security Checkpoint (كمين شرطة / نقطة تفتيش)
  function buildCheckpointMesh(cp) {
    const g = new T.Group();
    g.position.set(cp.x - originX, 0, cp.z - originZ);
    g.rotation.y = cp.yaw;

    const steelMat = new T.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.8, roughness: 0.32 });
    const concMat = new T.MeshStandardMaterial({ color: 0xa0a4a8, roughness: 0.9 });
    const stripeMat = new T.MeshStandardMaterial({ color: 0xd92626, roughness: 0.45 });
    const whiteMat = new T.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.4 });

    // Overhead steel gantry spanning the 22 m highway
    for (const sx of [-12.5, 12.5]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.32, 0.38, 7.2, 8), steelMat);
      post.position.set(sx, 3.6, 0);
      post.castShadow = true;
      g.add(post);
    }
    const truss = new T.Mesh(new T.BoxGeometry(26, 0.95, 1.1), steelMat);
    truss.position.set(0, 6.9, 0);
    g.add(truss);

    // Reflective green/red Arabic overhead sign
    const signBoard = new T.Mesh(
      new T.BoxGeometry(11.5, 2.15, 0.35),
      new T.MeshBasicMaterial({ map: makeSignTexture(cp.label, "هدّئ السرعة — نقطة تفتيش", "#0f3a60", "#fff") })
    );
    signBoard.position.set(0, 7.65, 0);
    g.add(signBoard);

    // Concrete Jersey barriers on shoulders framing inspection lane
    for (const bx of [-8.8, -6.2, 6.2, 8.8]) {
      const bar = new T.Mesh(new T.BoxGeometry(2.2, 1.05, 0.72), concMat);
      bar.position.set(bx, 0.52, -3.2);
      bar.castShadow = true;
      g.add(bar);
    }

    // Guard booth cabin
    const booth = new T.Mesh(new T.BoxGeometry(2.8, 3.1, 2.8), whiteMat);
    booth.position.set(10.8, 1.55, 1.2);
    booth.castShadow = true;
    g.add(booth);
    const roof = new T.Mesh(new T.BoxGeometry(3.4, 0.3, 3.4), steelMat);
    roof.position.set(10.8, 3.2, 1.2);
    g.add(roof);

    // Animated red/white striped boom gate arm (lifts automatically when car slows!)
    const gatePivot = new T.Group();
    gatePivot.position.set(5.4, 1.18, 0.2);
    const arm = new T.Mesh(new T.BoxGeometry(9.6, 0.18, 0.18), stripeMat);
    arm.position.set(-4.8, 0, 0);
    gatePivot.add(arm);
    for (let i = 1; i < 8; i += 2) {
      const seg = new T.Mesh(new T.BoxGeometry(1.1, 0.20, 0.20), whiteMat);
      seg.position.set(-i * 1.18, 0, 0);
      gatePivot.add(seg);
    }
    g.add(gatePivot);

    // Flashing Red & Blue Police Strobe Beacons
    const redMat = new T.MeshBasicMaterial({ color: 0xff2222 });
    const blueMat = new T.MeshBasicMaterial({ color: 0x2277ff });
    const rOrb = new T.Mesh(new T.SphereGeometry(0.42, 10, 10), redMat);
    rOrb.position.set(-6.8, 7.6, 0.65);
    const bOrb = new T.Mesh(new T.SphereGeometry(0.42, 10, 10), blueMat);
    bOrb.position.set(6.8, 7.6, 0.65);
    g.add(rOrb, bOrb);
    strobeLights.push({ red: redMat, blue: blueMat });

    // Warning painted strips on road before checkpoint
    for (const rz of [-18, -14, -10]) {
      const strip = new T.Mesh(
        new T.PlaneGeometry(20, 0.85).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xf59e0b, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      strip.position.set(0, 0.12, rz);
      g.add(strip);
    }

    return { group: g, gatePivot, cp };
  }

  // Iconic Egyptian Landmarks
  function buildLandmark(gov) {
    const g = new T.Group();
    g.position.set(gov.x - originX, 0, gov.z - originZ);

    if (gov.landmark === "pyramids") {
      // Great Pyramids of Giza (right beside the starting view!)
      const sandMat = new T.MeshStandardMaterial({ color: 0xc9a774, roughness: 0.92, metalness: 0.02 });
      const specs = [
        { x: -340, z: -260, base: 230, h: 146 }, // Khufu
        { x: -580, z: -480, base: 215, h: 136 }, // Khafre
        { x: -790, z: -650, base: 108, h: 65 },  // Menkaure
      ];
      specs.forEach((sp) => {
        const pyrGeo = new T.ConeGeometry(sp.base * 0.707, sp.h, 4);
        pyrGeo.rotateY(Math.PI / 4);
        const m = new T.Mesh(pyrGeo, sandMat);
        m.position.set(sp.x, sp.h / 2 - 2, sp.z);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      });
    } else if (gov.landmark === "tower") {
      // Iconic Cairo Tower lotus silhouette
      const mat = new T.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.65, metalness: 0.2 });
      const shaft = new T.Mesh(new T.CylinderGeometry(8.5, 13.5, 165, 16), mat);
      shaft.position.set(-140, 82, -160);
      g.add(shaft);
      const lotus = new T.Mesh(new T.CylinderGeometry(16, 8.5, 22, 16), mat);
      lotus.position.set(-140, 168, -160);
      g.add(lotus);
      const mast = new T.Mesh(new T.CylinderGeometry(0.6, 1.4, 28, 8), mat);
      mast.position.set(-140, 192, -160);
      g.add(mast);
    } else if (gov.landmark === "temple") {
      // Luxor Sandstone Pylon & Twin Obelisks
      const stone = new T.MeshStandardMaterial({ color: 0xc29c68, roughness: 0.9 });
      for (const px of [-36, 36]) {
        const pylon = new T.Mesh(new T.BoxGeometry(36, 28, 12), stone);
        pylon.position.set(px - 160, 14, -140);
        g.add(pylon);
      }
      for (const ox of [-24, 24]) {
        const ob = new T.Mesh(new T.CylinderGeometry(1.1, 2.2, 26, 4), stone);
        ob.position.set(ox - 160, 13, -122);
        g.add(ob);
      }
    } else if (gov.landmark === "highdam") {
      const rock = new T.MeshStandardMaterial({ color: 0x6f685f, roughness: 0.95 });
      const dam = new T.Mesh(new T.BoxGeometry(340, 26, 52), rock);
      dam.position.set(0, 12, 260);
      g.add(dam);
    }

    return g;
  }

  // Stream roads, gas stations, checkpoints, governorate skylines & landmarks around car
  function refreshStreamedWorld(carLocalX, carLocalZ) {
    const wx = originX + carLocalX;
    const wz = originZ + carLocalZ;
    lastStreamX = wx;
    lastStreamZ = wz;

    clearGroup(streamRoadGroup);
    clearGroup(streamGasGroup);
    clearGroup(streamCpGroup);
    clearGroup(streamCityGroup);
    clearGroup(streamLandmarkGroup);
    activeGasMeshes = [];
    activeCpMeshes = [];
    activeColliders = [];
    strobeLights = [];

    const DRAW_DIST = 2600;

    // 1. Stream visible Highway chunks (clipped nicely around car for crisp precision!)
    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const s = ROAD_SEGMENTS[i];
      const apx = wx - s.ax;
      const apz = wz - s.az;
      const proj = apx * s.ux + apz * s.uz;
      const tStart = Math.max(0, proj - DRAW_DIST);
      const tEnd = Math.min(s.len, proj + DRAW_DIST);
      if (tEnd <= tStart) continue;
      // Check perpendicular distance from road
      const midT = (tStart + tEnd) * 0.5;
      const mx = s.ax + s.ux * midT;
      const mz = s.az + s.uz * midT;
      if (Math.hypot(wx - mx, wz - mz) > DRAW_DIST + 400) continue;

      const chunkLen = tEnd - tStart;
      const geo = new T.PlaneGeometry(24, chunkLen);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let vi = 0; vi < uv.count; vi++) {
        uv.setY(vi, uv.getY(vi) * (chunkLen / 34));
      }
      const m = new T.Mesh(geo, roadMat);
      m.position.set(mx - originX, 0.08, mz - originZ);
      m.rotation.y = s.yaw;
      m.receiveShadow = true;
      streamRoadGroup.add(m);
    }

    // 2. Stream nearby Gas Stations
    for (let i = 0; i < GAS_STATIONS.length; i++) {
      const gs = GAS_STATIONS[i];
      if (Math.hypot(wx - gs.x, wz - gs.z) < 2300) {
        const mesh = buildGasStationMesh(gs);
        streamGasGroup.add(mesh);
        activeGasMeshes.push({ gs, mesh });
      }
    }

    // 3. Stream nearby Security Checkpoints
    for (let i = 0; i < CHECKPOINTS.length; i++) {
      const cp = CHECKPOINTS[i];
      if (Math.hypot(wx - cp.x, wz - cp.z) < 2300) {
        const built = buildCheckpointMesh(cp);
        streamCpGroup.add(built.group);
        activeCpMeshes.push(built);
      }
    }

    // 4. Stream nearby Governorate Urban Clusters & Iconic Landmarks
    for (let i = 0; i < GOVERNORATES.length; i++) {
      const gov = GOVERNORATES[i];
      const dist = Math.hypot(wx - gov.x, wz - gov.z);
      if (dist < 2400) {
        // City name entrance sign board
        const sign = new T.Mesh(
          new T.BoxGeometry(16, 4.2, 0.45),
          new T.MeshBasicMaterial({ map: makeSignTexture("أهلاً بكم في " + gov.name, gov.capital, "#0b5c34", "#fff") })
        );
        sign.position.set(gov.x - originX, 8.2, gov.z - originZ + 110);
        streamCityGroup.add(sign);

        // Streamed apartment/tower blocks arranged safely off the central highway
        const count = gov.size * 10;
        for (let b = 0; b < count; b++) {
          const ang = (b / count) * Math.PI * 2 + hash2(b, i) * 0.4;
          const rad = 115 + hash2(i, b) * (gov.size * 140 + 180);
          const bx = gov.x + Math.cos(ang) * rad;
          const bz = gov.z + Math.sin(ang) * rad;
          if (nearestRoadDist(bx, bz).dist < 30) continue;
          const bw = 16 + hash2(bx, bz) * 20;
          const bd = 16 + hash2(bz, bx) * 18;
          const bh = 14 + hash2(b * 3, i) * (gov.size === 3 ? 62 : 28);
          const bm = new T.Mesh(new T.BoxGeometry(bw, bh, bd), buildingMat);
          bm.position.set(bx - originX, bh / 2 - 0.5, bz - originZ);
          bm.castShadow = bh < 45;
          bm.receiveShadow = true;
          streamCityGroup.add(bm);
          activeColliders.push({
            minX: bx - bw / 2 - 1.2,
            maxX: bx + bw / 2 + 1.2,
            minZ: bz - bd / 2 - 1.2,
            maxZ: bz + bd / 2 + 1.2,
          });
        }

        if (gov.landmark) {
          streamLandmarkGroup.add(buildLandmark(gov));
        }
      }
    }
  }

  // ---------- Interactive Full-Screen Egypt Map Drawing ----------
  function drawEgyptOverview(canvas, wx, wz, carYaw, onGovClick) {
    if (!canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, W, H);

    // Sea backdrop
    const seaGrad = g.createLinearGradient(0, 0, 0, H);
    seaGrad.addColorStop(0, "#0b2540");
    seaGrad.addColorStop(1, "#061526");
    g.fillStyle = seaGrad;
    g.fillRect(0, 0, W, H);

    const toXY = (x, z) => {
      const px = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * W;
      const py = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * H;
      return [px, py];
    };

    // Draw Egypt land polygon
    g.beginPath();
    EGYPT_BORDER.forEach((p, idx) => {
      const [px, py] = toXY(p.x, p.z);
      if (idx === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
    g.fillStyle = "#3c3224";
    g.fill();
    g.strokeStyle = "#8a7554";
    g.lineWidth = 2;
    g.stroke();

    // Draw Nile River ribbon
    g.beginPath();
    NILE_PTS.forEach((p, idx) => {
      const [px, py] = toXY(p.x, p.z);
      if (idx === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.strokeStyle = "#1d78b5";
    g.lineWidth = Math.max(2, W / 180);
    g.stroke();

    // Draw Highways
    g.strokeStyle = "rgba(245, 190, 82, 0.55)";
    g.lineWidth = Math.max(1.2, W / 360);
    ROAD_SEGMENTS.forEach((s) => {
      const [ax, ay] = toXY(s.ax, s.az);
      const [bx, by] = toXY(s.bx, s.bz);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    });

    // Draw Gas Stations (tiny orange dots on large map)
    if (W > 220) {
      g.fillStyle = "#ff5a1f";
      GAS_STATIONS.forEach((gs) => {
        const [gx, gy] = toXY(gs.x, gs.z);
        g.fillRect(gx - 1.5, gy - 1.5, 3, 3);
      });
      g.fillStyle = "#38bdf8";
      CHECKPOINTS.forEach((cp) => {
        const [cx, cy] = toXY(cp.x, cp.z);
        g.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      });
    }

    // Draw all 27 Governorates
    g.textAlign = "center";
    GOVERNORATES.forEach((gov) => {
      const [gx, gy] = toXY(gov.x, gov.z);
      g.beginPath();
      g.arc(gx, gy, W > 220 ? (gov.size === 3 ? 5 : 3.2) : 2.1, 0, Math.PI * 2);
      g.fillStyle = gov.landmark ? "#fbbf24" : "#f1f5f9";
      g.fill();
      if (W > 220) {
        g.fillStyle = "#f8fafc";
        g.font = gov.size === 3 ? "800 12px Cairo,sans-serif" : "600 10px Cairo,sans-serif";
        g.fillText(gov.name, gx, gy - 8);
      }
    });

    // Player live Raptor R marker
    const [px, py] = toXY(wx, wz);
    g.save();
    g.translate(px, py);
    g.rotate(carYaw);
    g.fillStyle = "#ff7a1a";
    g.strokeStyle = "#fff";
    g.lineWidth = 1.5;
    const sz = W > 220 ? 9 : 6;
    g.beginPath();
    g.moveTo(0, -sz);
    g.lineTo(sz * 0.72, sz * 0.75);
    g.lineTo(0, sz * 0.35);
    g.lineTo(-sz * 0.72, sz * 0.75);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    if (W > 220 && onGovClick) {
      canvas._toGov = (mx, my) => {
        let best = null;
        let bd = 26;
        GOVERNORATES.forEach((gov) => {
          const [gx, gy] = toXY(gov.x, gov.z);
          const d = Math.hypot(mx - gx, my - gy);
          if (d < bd) {
            bd = d;
            best = gov;
          }
        });
        return best;
      };
    }
  }

  // ---------- Public API ----------
  window.EgyptMap = {
    GOVERNORATES,
    GAS_STATIONS,
    CHECKPOINTS,
    init(scene, maxAniso) {
      if (!rootGroup) buildSharedGroups(scene, maxAniso);
    },
    isActive() {
      return active;
    },
    setActive(val) {
      active = Boolean(val);
      if (rootGroup) rootGroup.visible = active;
      if (active) {
        lastTerrainX = 1e12;
        lastStreamX = 1e12;
      }
    },
    getOrigin() {
      return { x: originX, z: originZ };
    },
    getWorldPos(localX, localZ) {
      return { x: originX + localX, z: originZ + localZ };
    },
    getFuel() {
      return fuel;
    },
    refillFuel() {
      fuel = 100;
    },
    getNearestGovInfo(localX, localZ) {
      return getNearestGov(originX + localX, originZ + localZ);
    },
    getSpawnForGov(govId) {
      const gov = GOV_BY_ID[govId] || GOV_BY_ID.giza;
      originX = gov.x;
      originZ = gov.z;
      lastTerrainX = 1e12;
      lastStreamX = 1e12;
      rebuildTerrainPatch(0, 0);
      refreshStreamedWorld(0, 0);
      if (govId === "giza") {
        // Spawn right on the Cairo–Giza axis facing the Pyramids & Gas Station!
        return { x: 0, z: 0, y: 0.4, yaw: sYaw };
      }
      return { x: 0, z: 0, y: 0.4, yaw: 0 };
    },
    getNearestGasStation(localX, localZ) {
      const wx = originX + localX;
      const wz = originZ + localZ;
      let best = GAS_STATIONS[0];
      let bd = 1e18;
      for (const gs of GAS_STATIONS) {
        const d2 = (wx - gs.x) * (wx - gs.x) + (wz - gs.z) * (wz - gs.z);
        if (d2 < bd) {
          bd = d2;
          best = gs;
        }
      }
      return best;
    },
    teleportToGas(gs) {
      originX = gs.roadX;
      originZ = gs.roadZ;
      lastTerrainX = 1e12;
      lastStreamX = 1e12;
      rebuildTerrainPatch(0, 0);
      refreshStreamedWorld(0, 0);
      return { x: 0, z: 0, y: 0.4, yaw: gs.yaw };
    },
    sampleGround(localX, localZ, outObj) {
      const wx = originX + localX;
      const wz = originZ + localZ;
      const eps = 2.0;
      const h = terrainHeight(wx, wz);
      const hx = terrainHeight(wx + eps, wz);
      const hz = terrainHeight(wx, wz + eps);
      const nx = h - hx;
      const ny = eps;
      const nz = h - hz;
      const inv = 1 / Math.hypot(nx, ny, nz);
      outObj.y = h;
      outObj.nx = nx * inv;
      outObj.ny = ny * inv;
      outObj.nz = nz * inv;
      outObj.hit = true;
      return outObj;
    },
    // Soft building collision inside active streamed governorate blocks
    resolveCollisions(carPos, vel) {
      const wx = originX + carPos.x;
      const wz = originZ + carPos.z;
      const rad = 2.2;
      let hit = false;
      for (let i = 0; i < activeColliders.length; i++) {
        const c = activeColliders[i];
        const cx = Math.max(c.minX, Math.min(c.maxX, wx));
        const cz = Math.max(c.minZ, Math.min(c.maxZ, wz));
        const dx = wx - cx;
        const dz = wz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < rad * rad) {
          const d = Math.sqrt(d2) || 0.01;
          const nx = dx / d;
          const nz = dz / d;
          carPos.x += nx * (rad - d);
          carPos.z += nz * (rad - d);
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            vel.x -= 1.4 * vn * nx;
            vel.z -= 1.4 * vn * nz;
            vel.multiplyScalar(0.75);
          }
          hit = true;
        }
      }
      // World border clamping (1,220 km × 1,100 km)
      if (wx < WORLD_MIN_X + 100) { carPos.x += WORLD_MIN_X + 100 - wx; vel.x = Math.abs(vel.x) * 0.4; }
      if (wx > WORLD_MAX_X - 100) { carPos.x -= wx - (WORLD_MAX_X - 100); vel.x = -Math.abs(vel.x) * 0.4; }
      if (wz < WORLD_MIN_Z + 100) { carPos.z += WORLD_MIN_Z + 100 - wz; vel.z = Math.abs(vel.z) * 0.4; }
      if (wz > WORLD_MAX_Z - 100) { carPos.z -= wz - (WORLD_MAX_Z - 100); vel.z = -Math.abs(vel.z) * 0.4; }
      return hit;
    },
    // Floating-origin rebase to keep WebGL 32-bit floats razor-sharp everywhere across Egypt!
    rebaseIfNeeded(carPos, camPos, lastSafePos) {
      if (Math.abs(carPos.x) > 360 || Math.abs(carPos.z) > 360) {
        const dx = carPos.x;
        const dz = carPos.z;
        originX += dx;
        originZ += dz;
        carPos.x -= dx;
        carPos.z -= dz;
        camPos.x -= dx;
        camPos.z -= dz;
        if (lastSafePos) {
          lastSafePos.x -= dx;
          lastSafePos.z -= dz;
        }
        // Shift streamed groups smoothly
        terrainMesh.position.x -= dx;
        terrainMesh.position.z -= dz;
        waterMesh.position.x -= dx;
        waterMesh.position.z -= dz;
        [streamRoadGroup, streamGasGroup, streamCpGroup, streamCityGroup, streamLandmarkGroup].forEach((grp) => {
          grp.children.forEach((ch) => {
            ch.position.x -= dx;
            ch.position.z -= dz;
          });
        });
        return { dx, dz };
      }
      return null;
    },
    update(dt, carLocalX, carLocalZ, speedMs, boosting, onEvent) {
      if (!active) return;
      const wx = originX + carLocalX;
      const wz = originZ + carLocalZ;

      // Rebuild terrain patch when moving > 110 m
      if (Math.hypot(wx - lastTerrainX, wz - lastTerrainZ) > 110) {
        rebuildTerrainPatch(carLocalX, carLocalZ);
      }
      // Stream roads, gas stations, checkpoints & cities when moving > 420 m
      if (Math.hypot(wx - lastStreamX, wz - lastStreamZ) > 420) {
        refreshStreamedWorld(carLocalX, carLocalZ);
      }

      // Realistic gradual fuel consumption (never punishes idling)
      if (speedMs > 1.0) {
        const burn = (0.045 + speedMs * 0.0042) * (boosting ? 1.85 : 1.0) * dt;
        fuel = Math.max(0, fuel - burn);
      }

      // Gas station refueling bay check
      for (let i = 0; i < activeGasMeshes.length; i++) {
        const { gs } = activeGasMeshes[i];
        const d = Math.hypot(wx - gs.x, wz - gs.z);
        if (d < 15.5) {
          if (fuel < 99.5) {
            fuel = Math.min(100, fuel + dt * 48);
            if (onEvent) onEvent("refuel", gs.nearGov, fuel);
          }
          break;
        }
      }

      // Checkpoint boom gate animation + strobe flash + pass check
      const flash = Math.floor(performance.now() / 180) % 2 === 0;
      for (let i = 0; i < strobeLights.length; i++) {
        strobeLights[i].red.color.setHex(flash ? 0xff2222 : 0x330505);
        strobeLights[i].blue.color.setHex(!flash ? 0x2277ff : 0x051633);
      }
      for (let i = 0; i < activeCpMeshes.length; i++) {
        const item = activeCpMeshes[i];
        const cp = item.cp;
        if (cp.passedCooldown > 0) cp.passedCooldown -= dt;
        const d = Math.hypot(wx - cp.x, wz - cp.z);
        const wantOpen = d < 32 && speedMs * 3.6 < 80;
        const targetAng = wantOpen ? -Math.PI * 0.44 : 0;
        cp.gateAngle += (targetAng - cp.gateAngle) * Math.min(1, dt * 4.5);
        item.gatePivot.rotation.z = cp.gateAngle;

        if (d < 10 && cp.passedCooldown <= 0) {
          cp.passedCooldown = 12;
          const kmh = speedMs * 3.6;
          if (onEvent) onEvent(kmh <= 75 ? "cp_safe" : "cp_fast", cp.label, kmh);
        }
      }
    },
    drawRadar(canvas, carLocalX, carLocalZ, carYaw) {
      drawEgyptOverview(canvas, originX + carLocalX, originZ + carLocalZ, carYaw);
    },
    drawFullMap(canvas, carLocalX, carLocalZ, carYaw) {
      drawEgyptOverview(canvas, originX + carLocalX, originZ + carLocalZ, carYaw, true);
    },
  };
})();
