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
    if (nearestNileDist(wx, wz) < 220 && nearestRoadDist(wx, wz).dist > 44) return true;
    return false;
  }

  // Continuous sculpted Egyptian desert terrain height (world meters)
  function rawTerrainHeight(wx, wz) {
    const ll = worldToLatLon(wx, wz);

    // Rugged Sinai & Red Sea Mountains (sharp craggy ridges)
    const isMountain = (ll.lon > 32.65 && ll.lat < 30.5) || (ll.lon > 33.0 && ll.lat < 28.4);
    if (isMountain) {
      const m1 = vnoise(wx * 0.00048, wz * 0.00048);
      const m2 = 1.0 - Math.abs(vnoise(wx * 0.0016, wz * 0.0016) * 2.0 - 1.0);
      const m3 = vnoise(wx * 0.0042, wz * 0.0042);
      return m1 * m1 * 56 + m2 * 18 + m3 * 4 - 2.0;
    }

    // Iconic windswept Sahara Desert dunes with crisp crests (entire Egypt desert!)
    const warpX = wx + (vnoise(wx * 0.0006, wz * 0.0006) - 0.5) * 420;
    const warpZ = wz + (vnoise(wx * 0.0006 + 19.3, wz * 0.0006 + 7.1) - 0.5) * 420;
    const duneRidge = 1.0 - Math.abs(Math.sin(warpX * 0.0046 + warpZ * 0.0024));
    const duneSharp = Math.pow(duneRidge, 1.65);
    const broad = vnoise(wx * 0.00072, wz * 0.00072);
    const fine = vnoise(wx * 0.0048, wz * 0.0048);
    // Slightly gentler rolling sand dunes close to coastal north & Nile banks
    const nileD = nearestNileDist(wx, wz);
    const coastalScale = ll.lat > 31.0 && ll.lon < 32.2 ? 0.45 : (nileD < 6000 ? 0.35 : 1.0);
    return (broad * 13.5 + duneSharp * 8.5 + fine * 1.4 - 2.2) * coastalScale;
  }

  function terrainHeight(wx, wz) {
    const roadInfo = nearestRoadDist(wx, wz);
    const baseH = rawTerrainHeight(wx, wz);
    // Crisp flat roadbed embankment directly beneath highways (zero dune bleed or z-fighting)
    if (roadInfo.dist < 19.5) return 0.0;
    if (roadInfo.dist < 68) {
      const t = (roadInfo.dist - 19.5) / 48.5;
      const s = t * t * (3 - 2 * t);
      return baseH * s;
    }
    // Flatten around governorate centers
    const ng = getNearestGov(wx, wz);
    if (ng.dist < 260) return 0.0;
    if (ng.dist < 440) {
      const t = (ng.dist - 260) / 180;
      const s = t * t * (3 - 2 * t);
      return baseH * s;
    }
    return baseH;
  }

  // 100% Authentic Richly-Saturated Egyptian Desert Palette
  function terrainColorHex(wx, wz, outColor) {
    const ll = worldToLatLon(wx, wz);
    const roadD = nearestRoadDist(wx, wz).dist;
    const n = vnoise(wx * 0.0028, wz * 0.0028);
    const n2 = vnoise(wx * 0.011 + 5.7, wz * 0.011 + 2.3);
    const h = rawTerrainHeight(wx, wz);

    if (roadD < 28) {
      // Rich compacted warm amber-limestone highway embankment
      outColor.setRGB(0.66 + n * 0.06, 0.50 + n * 0.05, 0.30 + n * 0.04);
      return;
    }
    if (ll.lon > 32.65 && ll.lat < 30.4) {
      // Sinai & Red Sea vivid copper-terracotta sandstone & dark basalt ridges
      const rock = Math.max(0, Math.min(1, h / 28));
      outColor.setRGB(
        0.74 - rock * 0.16 + n * 0.10,
        0.41 - rock * 0.12 + n * 0.07,
        0.21 - rock * 0.08 + n * 0.04
      );
      return;
    }
    if (ll.lat > 31.05 && ll.lon < 32.0) {
      // North Coast warm sunlit golden-cream desert sand
      outColor.setRGB(0.88 + n * 0.06, 0.72 + n * 0.06, 0.45 + n * 0.05);
      return;
    }
    // Iconic vibrant Sahara golden-amber dunes with warm sunlit crests & deep ochre troughs
    const crest = Math.max(0, Math.min(1, (h - 2.0) / 14.0));
    outColor.setRGB(
      0.86 + crest * 0.11 + (n - 0.5) * 0.10 + (n2 - 0.5) * 0.04,
      0.62 + crest * 0.11 + (n - 0.5) * 0.08 + (n2 - 0.5) * 0.04,
      0.30 + crest * 0.06 + (n - 0.5) * 0.05 + (n2 - 0.5) * 0.03
    );
  }

  // ---------- Ultra-Sharp 1024px Procedural Desert & Highway PBR Textures ----------
  function makeHighwayTextures(maxAniso) {
    const W = 1024, H = 1024;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    const bc = document.createElement("canvas");
    bc.width = W; bc.height = H;
    const bg = bc.getContext("2d");

    // Rich dark realistic charcoal tarmac base (high contrast against amber/white markings!)
    g.fillStyle = "#16191f";
    g.fillRect(0, 0, W, H);
    bg.fillStyle = "#7a7a7a";
    bg.fillRect(0, 0, W, H);

    // Subtle paved asphalt longitudinal banding (ultra-realistic road rollers!)
    [0, 0.25, 0.5, 0.75].forEach((bx, idx) => {
      g.fillStyle = idx % 2 === 0 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.025)";
      g.fillRect(bx * W, 0, W * 0.25, H);
    });

    // High-frequency crushed-stone mineral aggregate (crystal-clear close-up texture!)
    for (let i = 0; i < 95000; i++) {
      const px = Math.random() * W;
      const py = Math.random() * H;
      const s = Math.random() < 0.8 ? 1.5 : 2.5;
      const v = 22 + Math.floor(Math.random() * 44);
      g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      g.fillRect(px, py, s, s);
      const bv = 90 + Math.floor(Math.random() * 110);
      bg.fillStyle = `rgb(${bv},${bv},${bv})`;
      bg.fillRect(px, py, s, s);
    }

    // Fine rubber tire-track darkening in all 4 traffic lanes
    [0.145, 0.235, 0.325, 0.415, 0.585, 0.675, 0.765, 0.855].forEach((lx) => {
      const gr = g.createLinearGradient(lx * W - 26, 0, lx * W + 26, 0);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(0.5, "rgba(7,8,10,0.38)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(lx * W - 26, 0, 52, H);
    });

    // Subtle organic desert sand dusting on very outer road edges (natural blend!)
    const leftSand = g.createLinearGradient(0, 0, 68, 0);
    leftSand.addColorStop(0, "rgba(182,146,96,0.68)");
    leftSand.addColorStop(0.45, "rgba(182,146,96,0.18)");
    leftSand.addColorStop(1, "rgba(182,146,96,0)");
    g.fillStyle = leftSand;
    g.fillRect(0, 0, 68, H);
    const rightSand = g.createLinearGradient(W, 0, W - 68, 0);
    rightSand.addColorStop(0, "rgba(182,146,96,0.68)");
    rightSand.addColorStop(0.45, "rgba(182,146,96,0.18)");
    rightSand.addColorStop(1, "rgba(182,146,96,0)");
    g.fillStyle = rightSand;
    g.fillRect(W - 68, 0, 68, H);

    // Subtle asphalt tar crack seams
    g.strokeStyle = "rgba(9,10,12,0.58)";
    g.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      let cx = 90 + Math.random() * (W - 180);
      let cy = Math.random() * H;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let seg = 0; seg < 10; seg++) {
        cx += (Math.random() - 0.5) * 28;
        cy += 18 + Math.random() * 24;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }

    // Crisp Egyptian highway rumble strip notches inside white shoulders
    g.fillStyle = "rgba(10,12,16,0.52)";
    for (let y = 0; y < H; y += 22) {
      g.fillRect(62, y, 10, 9);
      g.fillRect(W - 72, y, 10, 9);
    }

    // Razor-sharp reflective solid white edge lines
    g.fillStyle = "#f2f5f8";
    g.fillRect(36, 0, 14, H);
    g.fillRect(W - 50, 0, 14, H);

    // Razor-sharp double amber Egyptian highway median lines
    g.fillStyle = "#101216";
    g.fillRect(W / 2 - 22, 0, 44, H);
    g.fillStyle = "#f5b82e";
    g.fillRect(W / 2 - 17, 0, 11, H);
    g.fillRect(W / 2 + 6, 0, 11, H);

    // Crisp white dashed lane markers (2 lanes each direction)
    g.fillStyle = "#eef2f6";
    for (let y = 24; y < H; y += 170) {
      g.fillRect(W * 0.275 - 5, y, 10, 82);
      g.fillRect(W * 0.725 - 5, y, 10, 82);
    }

    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = maxAniso;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.encoding = T.sRGBEncoding;

    const bump = new T.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.anisotropy = maxAniso;
    bump.magFilter = T.LinearFilter;
    bump.minFilter = T.LinearMipmapLinearFilter;

    return { map, bump };
  }

  // Ultra-sharp 1024px tiled Sahara Wind-Rippled Sand & Pebble PBR textures
  function makeDesertSandTextures(maxAniso) {
    const W = 1024, H = 1024;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    const bc = document.createElement("canvas");
    bc.width = W; bc.height = H;
    const bg = bc.getContext("2d");

    g.fillStyle = "#e8d6b8";
    g.fillRect(0, 0, W, H);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, W, H);

    // Crisp tileable wind-blown Sahara sand ripples
    const img = g.getImageData(0, 0, W, H);
    const bimg = bg.getImageData(0, 0, W, H);
    const d = img.data;
    const bd = bimg.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = (x / W) * Math.PI * 2;
        const v = (y / H) * Math.PI * 2;
        const warp = Math.sin(u * 2 + v * 1) * 0.45 + Math.cos(u * 1 - v * 3) * 0.25;
        const rip = Math.sin(v * 26 + u * 4 + warp * 2.5);
        const crest = Math.pow(rip * 0.5 + 0.5, 1.3);
        const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        const gVal = (Math.abs(grain) - 0.5) * 26;
        const idx = (y * W + x) * 4;
        const shade = 216 + crest * 34 + gVal;
        d[idx] = Math.min(255, Math.max(0, shade + 6));
        d[idx + 1] = Math.min(255, Math.max(0, shade - 4));
        d[idx + 2] = Math.min(255, Math.max(0, shade - 24));
        d[idx + 3] = 255;
        const bv = Math.min(255, Math.max(0, 75 + crest * 150 + gVal * 1.4));
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    bg.putImageData(bimg, 0, 0);

    // Fine scattered desert limestone pebbles & dark grit
    for (let i = 0; i < 6500; i++) {
      const px = Math.random() * W;
      const py = Math.random() * H;
      const r = 1 + Math.random() * 2.4;
      g.fillStyle = Math.random() < 0.5 ? "rgba(130,96,58,0.45)" : "rgba(255,244,224,0.42)";
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }

    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(110, 110);
    map.anisotropy = maxAniso;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.encoding = T.sRGBEncoding;

    const bump = new T.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.repeat.set(110, 110);
    bump.anisotropy = maxAniso;
    bump.magFilter = T.LinearFilter;
    bump.minFilter = T.LinearMipmapLinearFilter;

    return { map, bump };
  }

  // Stratified Egyptian Limestone & Desert Sandstone Rock PBR Textures (512x512)
  function makeRockTextures(maxAniso) {
    const W = 512, H = 512;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    const bc = document.createElement("canvas");
    bc.width = W; bc.height = H;
    const bg = bc.getContext("2d");

    g.fillStyle = "#a87742";
    g.fillRect(0, 0, W, H);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, W, H);

    // Sedimentary horizontal erosion strata bands
    for (let y = 0; y < H; y += 3) {
      const wave = Math.sin(y * 0.065) * 0.5 + Math.cos(y * 0.19) * 0.35 + (Math.random() - 0.5) * 0.3;
      const lum = Math.floor(142 + wave * 34);
      const r = Math.min(255, Math.max(40, lum + 24));
      const gr = Math.min(255, Math.max(30, lum - 6));
      const b = Math.min(255, Math.max(20, lum - 44));
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(0, y, W, 3);
      const bv = Math.min(255, Math.max(20, Math.floor(128 + wave * 82)));
      bg.fillStyle = `rgb(${bv},${bv},${bv})`;
      bg.fillRect(0, y, W, 3);
    }
    // Weathered vertical fissures & limestone pitting
    for (let i = 0; i < 16000; i++) {
      const px = Math.random() * W;
      const py = Math.random() * H;
      const s = 1 + Math.random() * 2.5;
      const dark = Math.random() < 0.55;
      g.fillStyle = dark ? "rgba(52,36,22,0.32)" : "rgba(225,198,154,0.28)";
      g.fillRect(px, py, s, s * 0.7);
      bg.fillStyle = dark ? "rgba(28,28,28,0.4)" : "rgba(235,235,235,0.35)";
      bg.fillRect(px, py, s, s * 0.7);
    }
    g.strokeStyle = "rgba(42,28,16,0.55)";
    g.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      let cx = Math.random() * W;
      let cy = Math.random() * H;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        cx += (Math.random() - 0.5) * 26;
        cy += 10 + Math.random() * 22;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }

    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = maxAniso;
    map.encoding = T.sRGBEncoding;

    const bump = new T.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.anisotropy = maxAniso;
    return { map, bump };
  }

  // Generate organically sculpted, horizontally stratified desert boulder geometry
  function makeSculptedRockGeo(seed, radius) {
    const geo = new T.DodecahedronGeometry(radius, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const n1 = Math.sin(x * 1.9 + seed) * Math.cos(z * 1.7 - seed * 0.7);
      const n2 = Math.cos(y * 3.1 + seed * 1.3) * 0.22;
      const disp = 0.84 + n1 * 0.22 + n2;
      x *= disp * (1.1 + (hash2(seed, 3.1) - 0.5) * 0.45);
      z *= disp * (1.05 + (hash2(7.2, seed) - 0.5) * 0.45);
      // Natural wind-eroded flat desert rock top and slightly wider grounded base
      if (y > radius * 0.35) y = radius * 0.35 + (y - radius * 0.35) * 0.42;
      if (y < 0) y *= 0.78;
      y *= disp * 0.72;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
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

  function makeBuildingFacadeTex(maxAniso) {
    const W = 512, H = 512;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    // Warm Egyptian limestone-sandstone stucco facade
    g.fillStyle = "#cbb596";
    g.fillRect(0, 0, W, H);
    // Subtle plaster weathering noise
    for (let i = 0; i < 6500; i++) {
      const shade = 175 + Math.floor(Math.random() * 48);
      g.fillStyle = `rgba(${shade},${shade - 18},${shade - 42},0.35)`;
      g.fillRect(Math.random() * W, Math.random() * H, 3, 2);
    }
    // Floor cornices, recessed windows, balconies & warm lit interiors
    for (let r = 0; r < 10; r++) {
      const fy = r * 51;
      g.fillStyle = "#a38d70";
      g.fillRect(0, fy, W, 6);
      g.fillStyle = "#e0cfb2";
      g.fillRect(0, fy + 6, W, 3);
      for (let col = 0; col < 6; col++) {
        const x = col * 85 + 14;
        const y = fy + 13;
        // Recessed shadow surround
        g.fillStyle = "#5c4d3a";
        g.fillRect(x - 2, y - 2, 58, 30);
        // Dark reflective tinted glass OR warm evening interior glow
        const lit = Math.random() < 0.30;
        const gr = g.createLinearGradient(x, y, x, y + 26);
        if (lit) {
          gr.addColorStop(0, "#ffe4aa");
          gr.addColorStop(1, "#c87b28");
        } else {
          gr.addColorStop(0, "#101b28");
          gr.addColorStop(0.5, "#1f3347");
          gr.addColorStop(1, "#0d1620");
        }
        g.fillStyle = gr;
        g.fillRect(x, y, 54, 26);
        // Crisp window mullions
        g.fillStyle = "#4d453b";
        g.fillRect(x + 26, y, 2, 26);
        g.fillRect(x, y + 12, 54, 2);
        // Balcony ledge & railing every other column
        if ((col + r) % 2 === 0) {
          g.fillStyle = "#d9c7a8";
          g.fillRect(x - 4, y + 26, 62, 4);
          g.fillStyle = "rgba(40,40,44,0.65)";
          g.fillRect(x - 3, y + 20, 60, 2);
        }
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = maxAniso || 4;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makePyramidTextures(maxAniso) {
    const W = 512, H = 512;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const bc = document.createElement("canvas");
    bc.width = W; bc.height = H;
    const bg = bc.getContext("2d");
    g.fillStyle = "#c8a370";
    g.fillRect(0, 0, W, H);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, W, H);
    // Horizontal stepped limestone block courses (iconic Giza silhouette texture!)
    for (let y = 0; y < H; y += 12) {
      const shade = 166 + Math.floor(Math.random() * 44);
      g.fillStyle = `rgb(${shade + 22},${shade - 2},${shade - 40})`;
      g.fillRect(0, y, W, 11);
      g.fillStyle = "#6e512f";
      g.fillRect(0, y + 11, W, 1);
      bg.fillStyle = "#d0d0d0";
      bg.fillRect(0, y, W, 9);
      bg.fillStyle = "#303030";
      bg.fillRect(0, y + 9, W, 3);
      for (let x = ((y / 12) % 2) * 14; x < W; x += 28) {
        const bv = (Math.random() - 0.5) * 26;
        g.fillStyle = `rgba(${bv > 0 ? 255 : 60},${bv > 0 ? 230 : 40},${bv > 0 ? 180 : 20},0.16)`;
        g.fillRect(x, y, 27, 11);
        g.fillStyle = "rgba(65,45,25,0.45)";
        g.fillRect(x, y, 1, 11);
      }
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(6, 5);
    map.anisotropy = maxAniso || 4;
    map.encoding = T.sRGBEncoding;
    const bump = new T.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.repeat.set(6, 5);
    bump.anisotropy = maxAniso || 4;
    return { map, bump };
  }

  function makeHazardTex() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#f1f5f9";
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = "#dc2626";
    for (let x = -64; x < 320; x += 48) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x - 8, 64); g.lineTo(x - 32, 64);
      g.closePath(); g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.encoding = T.sRGBEncoding;
    return t;
  }

  function makeLatticeTex() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#2b2a29";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#ded6c8";
    g.lineWidth = 6;
    for (let i = -256; i < 512; i += 24) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke();
      g.beginPath(); g.moveTo(i, 256); g.lineTo(i + 256, 0); g.stroke();
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3, 6);
    t.encoding = T.sRGBEncoding;
    return t;
  }

  function makeShopFrontTex() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 192;
    const g = c.getContext("2d");
    g.fillStyle = "#dfd6c7";
    g.fillRect(0, 0, 512, 192);
    // Warm illuminated convenience store display windows
    for (const [wx, ww] of [[24, 140], [186, 140], [348, 140]]) {
      const gr = g.createLinearGradient(wx, 44, wx, 174);
      gr.addColorStop(0, "#fff2cf");
      gr.addColorStop(0.6, "#d9b984");
      gr.addColorStop(1, "#5c4a35");
      g.fillStyle = gr;
      g.fillRect(wx, 44, ww, 130);
      g.strokeStyle = "#1e293b";
      g.lineWidth = 6;
      g.strokeRect(wx, 44, ww, 130);
      // Shelf silhouettes
      g.fillStyle = "rgba(35,30,26,0.45)";
      g.fillRect(wx + 12, 128, ww - 24, 10);
      g.fillRect(wx + 12, 148, ww - 24, 10);
    }
    g.fillStyle = "#c92a2a";
    g.fillRect(0, 0, 512, 32);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    return t;
  }

  // Helper: Desert Date Palm Tree (adds iconic unmistakable Egyptian oasis realism!)
  function makeDesertPalm(lx, lz, y = 0, scale = 1.0, seedX = lx, seedZ = lz) {
    const grp = new T.Group();
    grp.position.set(lx, y, lz);
    const trunkMat = new T.MeshStandardMaterial({ color: 0x6e5134, roughness: 0.96 });
    const leafMat = new T.MeshStandardMaterial({ color: 0x4b6331, roughness: 0.85, side: T.DoubleSide });
    const h = 7.5 * scale;
    const trunk = new T.Mesh(new T.CylinderGeometry(0.18 * scale, 0.36 * scale, h, 7), trunkMat);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = (hash2(seedX, seedZ) - 0.5) * 0.14;
    trunk.castShadow = true;
    grp.add(trunk);
    const crownX = Math.sin(trunk.rotation.z) * -h * 0.45;
    const crownY = h * 0.96;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const frond = new T.Mesh(new T.PlaneGeometry(0.95 * scale, 4.2 * scale), leafMat);
      frond.position.set(crownX + Math.cos(ang) * 1.65 * scale, crownY - 0.25 * scale, Math.sin(ang) * 1.65 * scale);
      frond.rotation.set(0.85, -ang + Math.PI / 2, 0.18);
      grp.add(frond);
    }
    return grp;
  }

  // ---------- Runtime State ----------
  let sceneRef = null;
  let rootGroup = null;
  let terrainMesh = null;
  let waterMesh = null;
  let terrainMat = null;
  let roadMat = null;
  let shoulderMat = null;
  let railMat = null;
  let poleMat = null;
  let lampGlowMat = null;
  let studAmberMat = null;
  let studWhiteMat = null;
  let concreteMat = null;
  let poleDarkMat = null;
  let rockMat = null;
  let buildingMat = null;
  let junctionMat = null;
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
  let activeColliders = [];       // Axis-aligned AABBs (world coords)
  let activeCircleColliders = []; // Circles: poles, rocks, canopy columns, gantry posts { x, z, r }
  let activeOBBColliders = [];    // Oriented boxes: guardrails, shop, pump islands, booths, barriers
  let strobeLights = [];
  let fuel = 100; // 0..100%

  function pushCircleCollider(wx, wz, r) {
    activeCircleColliders.push({ x: wx, z: wz, r });
  }
  function pushOBBCollider(cx, cz, ux, uz, nx, nz, halfLen, halfWid) {
    activeOBBColliders.push({ cx, cz, ux, uz, nx, nz, halfLen, halfWid });
  }

  const TERRAIN_SPAN = 3000;
  const TERRAIN_SEGS = 112;
  const TERRAIN_STRIDE = TERRAIN_SEGS + 1;
  const heightGrid = new Float32Array(TERRAIN_STRIDE * TERRAIN_STRIDE);
  let terrainSnapX = 0;
  let terrainSnapZ = 0;
  let hasTerrainGrid = false;

  // Sample exact barycentric interpolated height of the RENDERED terrainMesh triangles
  // Guarantees 0.000 m sinking or floating anywhere across Egypt's desert dunes!
  function sampleMeshExactHeight(wx, wz, outObj) {
    if (!hasTerrainGrid) {
      const eps = 2.0;
      const h = terrainHeight(wx, wz);
      const hx = terrainHeight(wx + eps, wz);
      const hz = terrainHeight(wx, wz + eps);
      const nx = h - hx, ny = eps, nz = h - hz;
      const inv = 1 / Math.hypot(nx, ny, nz);
      outObj.y = Math.max(-1.62, h);
      outObj.nx = nx * inv; outObj.ny = ny * inv; outObj.nz = nz * inv; outObj.hit = true;
      return outObj;
    }
    const step = TERRAIN_SPAN / TERRAIN_SEGS;
    const half = TERRAIN_SPAN * 0.5;
    const fx = (wx - (terrainSnapX - half)) / step;
    const fz = (wz - (terrainSnapZ - half)) / step;
    const ix = Math.max(0, Math.min(TERRAIN_SEGS - 1, Math.floor(fx)));
    const iz = Math.max(0, Math.min(TERRAIN_SEGS - 1, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx - ix));
    const v = Math.max(0, Math.min(1, fz - iz));

    const h00 = heightGrid[iz * TERRAIN_STRIDE + ix];
    const h10 = heightGrid[iz * TERRAIN_STRIDE + ix + 1];
    const h01 = heightGrid[(iz + 1) * TERRAIN_STRIDE + ix];
    const h11 = heightGrid[(iz + 1) * TERRAIN_STRIDE + ix + 1];

    let h, nx, ny, nz;
    if (u + v <= 1.0) {
      h = h00 + (h10 - h00) * u + (h01 - h00) * v;
      nx = h00 - h10;
      ny = step;
      nz = h00 - h01;
    } else {
      const uu = 1.0 - u;
      const vv = 1.0 - v;
      h = h11 + (h01 - h11) * uu + (h10 - h11) * vv;
      nx = h01 - h11;
      ny = step;
      nz = h10 - h11;
    }
    const inv = 1 / Math.hypot(nx, ny, nz);
    // Keep vehicle buoyantly above Nile/Mediterranean/Red Sea water surface
    outObj.y = Math.max(-1.62, h);
    outObj.nx = nx * inv;
    outObj.ny = ny * inv;
    outObj.nz = nz * inv;
    outObj.hit = true;
    return outObj;
  }

  function buildSharedGroups(scene, maxAniso) {
    sceneRef = scene;
    rootGroup = new T.Group();
    rootGroup.visible = false;
    scene.add(rootGroup);

    // Continuous streaming vertex-colored + 1024px rippled-sand PBR desert terrain
    const sandTex = makeDesertSandTextures(maxAniso);
    const geo = new T.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI / 2);
    const colors = new Float32Array((TERRAIN_SEGS + 1) * (TERRAIN_SEGS + 1) * 3);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    terrainMat = new T.MeshStandardMaterial({
      vertexColors: true,
      map: sandTex.map,
      bumpMap: sandTex.bump,
      bumpScale: 0.90,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.42,
    });
    terrainMesh = new T.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    rootGroup.add(terrainMesh);

    // Shimmering vivid sapphire Mediterranean / Red Sea / Nile water sheet
    const waterGeo = new T.PlaneGeometry(TERRAIN_SPAN + 1400, TERRAIN_SPAN + 1400);
    waterGeo.rotateX(-Math.PI / 2);
    waterMesh = new T.Mesh(
      waterGeo,
      new T.MeshPhysicalMaterial({
        color: 0x065485,
        roughness: 0.06,
        metalness: 0.28,
        clearcoat: 1.0,
        envMapIntensity: 1.85,
      })
    );
    waterMesh.position.y = -1.6;
    waterMesh.visible = false;
    rootGroup.add(waterMesh);

    const hwTex = makeHighwayTextures(maxAniso);
    roadMat = new T.MeshStandardMaterial({
      map: hwTex.map,
      bumpMap: hwTex.bump,
      bumpScale: 0.085,
      roughness: 0.62,
      metalness: 0.09,
      envMapIntensity: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    junctionMat = new T.MeshStandardMaterial({
      color: 0x1d2026,
      bumpMap: hwTex.bump,
      bumpScale: 0.05,
      roughness: 0.80,
      metalness: 0.05,
      envMapIntensity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    shoulderMat = new T.MeshStandardMaterial({
      color: 0x9c825c,
      bumpMap: sandTex.bump,
      bumpScale: 0.28,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });

    railMat = new T.MeshStandardMaterial({
      color: 0xc2cbd4,
      metalness: 0.86,
      roughness: 0.28,
      envMapIntensity: 1.35,
    });

    poleMat = new T.MeshStandardMaterial({
      color: 0x6b7480,
      metalness: 0.82,
      roughness: 0.30,
      envMapIntensity: 1.25,
    });

    poleDarkMat = new T.MeshStandardMaterial({
      color: 0x1f252e,
      metalness: 0.65,
      roughness: 0.36,
    });

    concreteMat = new T.MeshStandardMaterial({
      color: 0x9c968b,
      bumpMap: sandTex.bump,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.02,
    });

    lampGlowMat = new T.MeshBasicMaterial({ color: 0xffd79a });
    studAmberMat = new T.MeshBasicMaterial({ color: 0xffbe2e });
    studWhiteMat = new T.MeshBasicMaterial({ color: 0xf4f8fc });

    const rockTex = makeRockTextures(maxAniso);
    rockMat = new T.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bump,
      bumpScale: 0.55,
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.26,
    });

    buildingMat = new T.MeshStandardMaterial({
      map: makeBuildingFacadeTex(maxAniso),
      roughness: 0.76,
      metalness: 0.14,
      envMapIntensity: 0.95,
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
    const half = TERRAIN_SPAN * 0.5;
    const snapX = Math.floor(wxCenter / step) * step;
    const snapZ = Math.floor(wzCenter / step) * step;
    terrainSnapX = snapX;
    terrainSnapZ = snapZ;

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
      const gx = Math.max(0, Math.min(TERRAIN_SEGS, Math.round((lx + half) / step)));
      const gz = Math.max(0, Math.min(TERRAIN_SEGS, Math.round((lz + half) / step)));
      heightGrid[gz * TERRAIN_STRIDE + gx] = y;
      terrainColorHex(wx, wz, tmpCol);
      col.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
    }
    hasTerrainGrid = true;
    pos.needsUpdate = true;
    col.needsUpdate = true;
    terrainMesh.geometry.computeVertexNormals();

    waterMesh.visible = hasWater;
    waterMesh.position.set(carLocalX, -1.6, carLocalZ);
  }

  function clearGroup(grp) {
    const sharedMats = new Set([roadMat, junctionMat, shoulderMat, railMat, poleMat, poleDarkMat, concreteMat, lampGlowMat, studAmberMat, studWhiteMat, rockMat, buildingMat, terrainMat]);
    while (grp.children.length > 0) {
      const ch = grp.children.pop();
      ch.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && !sharedMats.has(obj.material)) {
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

    // 4 Canopy support columns (with solid collision!)
    const colMat = new T.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.6, roughness: 0.3 });
    const gSin = Math.sin(gs.yaw);
    const gCos = Math.cos(gs.yaw);
    const gsToWorld = (lx, lz) => ({
      x: gs.x + lx * gCos + lz * gSin,
      z: gs.z - lx * gSin + lz * gCos,
    });
    for (const [cx, cz] of [[-6.5, -8], [6.5, -8], [-6.5, 8], [6.5, 8]]) {
      const col = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 6.1, 10), colMat);
      col.position.set(cx, 3.05, cz);
      col.castShadow = true;
      g.add(col);
      const cw = gsToWorld(cx, cz);
      pushCircleCollider(cw.x, cw.z, 0.52);
    }

    // Fuel dispenser islands + pumps (with solid OBB collision matching exact bay orientation!)
    const pumpMat = new T.MeshStandardMaterial({ color: 0x20252c, roughness: 0.4, metalness: 0.5 });
    const islandMat = new T.MeshStandardMaterial({ color: 0xbac0c8, roughness: 0.85 });
    for (const px of [-3.2, 3.2]) {
      const isl = new T.Mesh(new T.BoxGeometry(1.8, 0.25, 11), islandMat);
      isl.position.set(px, 0.25, 0);
      g.add(isl);
      const iw = gsToWorld(px, 0);
      pushOBBCollider(iw.x, iw.z, gSin, gCos, gCos, -gSin, 5.5, 0.92);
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

    // Convenience market building behind canopy (lit glass storefront + solid OBB collision!)
    const shopMatArr = new T.MeshStandardMaterial({ map: makeShopFrontTex(), roughness: 0.42, metalness: 0.18 });
    const shopSideMat = new T.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.86 });
    const shop = new T.Mesh(
      new T.BoxGeometry(8, 4.4, 18),
      [shopSideMat, shopMatArr, shopSideMat, shopSideMat, shopSideMat, shopSideMat]
    );
    shop.position.set(11.5, 2.3, 0);
    shop.castShadow = true;
    g.add(shop);
    const sw = gsToWorld(11.5, 0);
    pushOBBCollider(sw.x, sw.z, gSin, gCos, gCos, -gSin, 9.0, 4.1);

    // Yellow steel safety bollards protecting fuel pump islands
    const bollardMat = new T.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.5 });
    for (const bx of [-3.2, 3.2]) {
      for (const bz of [-6.0, 6.0]) {
        const bol = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 1.05, 8), bollardMat);
        bol.position.set(bx, 0.62, bz);
        bol.castShadow = true;
        g.add(bol);
      }
    }

    // Subtle warm under-canopy light glow pool on forecourt concrete
    const glowPool = new T.Mesh(
      new T.PlaneGeometry(18, 22).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xffd7a0, transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false })
    );
    glowPool.position.set(0, 0.19, 0);
    g.add(glowPool);

    // Crisp painted refueling lane stripes on apron
    const laneLineMat = new T.MeshBasicMaterial({ color: 0xf8fafc, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const lx of [-6.2, 0, 6.2]) {
      const ln = new T.Mesh(new T.PlaneGeometry(0.22, 16).rotateX(-Math.PI / 2), laneLineMat);
      ln.position.set(lx, 0.18, 0);
      g.add(ln);
    }

    const shopSign = new T.Mesh(
      new T.BoxGeometry(12, 1.8, 0.35),
      new T.MeshBasicMaterial({ map: makeSignTexture("محطة وقود مصر", "تزود مجاني — توقف هنا", "#c92a2a", "#fff") })
    );
    shopSign.position.set(7.4, 4.2, 0);
    shopSign.rotation.y = -Math.PI / 2;
    g.add(shopSign);

    // Tall roadside price pylon totem (visible from >1 km away + solid collision!)
    const pylonPole = new T.Mesh(new T.BoxGeometry(0.9, 10.5, 2.2), new T.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.6, roughness: 0.35 }));
    pylonPole.position.set(-10.5, 5.25, -14);
    g.add(pylonPole);
    const pyw = gsToWorld(-10.5, -14);
    pushCircleCollider(pyw.x, pyw.z, 1.25);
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

    const cSin = Math.sin(cp.yaw);
    const cCos = Math.cos(cp.yaw);
    const cpToWorld = (lx, lz) => ({
      x: cp.x + lx * cCos + lz * cSin,
      z: cp.z - lx * cSin + lz * cCos,
    });

    // Overhead steel gantry spanning the 22 m highway (solid cylindrical posts!)
    for (const sx of [-12.5, 12.5]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.32, 0.38, 7.2, 10), steelMat);
      post.position.set(sx, 3.6, 0);
      post.castShadow = true;
      g.add(post);
      const pw = cpToWorld(sx, 0);
      pushCircleCollider(pw.x, pw.z, 0.56);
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

    // Concrete Jersey barriers with authentic red/white hazard chevrons (+ solid collision!)
    const hazMat = new T.MeshStandardMaterial({ map: makeHazardTex(), roughness: 0.72 });
    for (const bx of [-8.8, -6.2, 6.2, 8.8]) {
      const bar = new T.Mesh(new T.BoxGeometry(2.2, 1.05, 0.72), hazMat);
      bar.position.set(bx, 0.62, -3.2);
      bar.castShadow = true;
      g.add(bar);
      const bw = cpToWorld(bx, -3.2);
      pushOBBCollider(bw.x, bw.z, cSin, cCos, cCos, -cSin, 0.45, 1.15);
    }

    // Guard booth cabin with dark glass inspection windows & rooftop AC (+ solid collision!)
    const booth = new T.Mesh(new T.BoxGeometry(2.8, 3.1, 2.8), whiteMat);
    booth.position.set(10.8, 1.65, 1.2);
    booth.castShadow = true;
    g.add(booth);
    const winGlass = new T.MeshStandardMaterial({ color: 0x0b1a2a, metalness: 0.55, roughness: 0.08, envMapIntensity: 1.8 });
    const winF = new T.Mesh(new T.BoxGeometry(2.2, 1.15, 2.88), winGlass);
    winF.position.set(10.8, 2.05, 1.2);
    g.add(winF);
    const winS = new T.Mesh(new T.BoxGeometry(2.88, 1.15, 2.2), winGlass);
    winS.position.set(10.8, 2.05, 1.2);
    g.add(winS);
    const roof = new T.Mesh(new T.BoxGeometry(3.6, 0.28, 3.6), steelMat);
    roof.position.set(10.8, 3.3, 1.2);
    g.add(roof);
    const acBox = new T.Mesh(new T.BoxGeometry(0.9, 0.55, 0.7), concMat);
    acBox.position.set(10.8, 3.65, 1.2);
    g.add(acBox);
    const bthW = cpToWorld(10.8, 1.2);
    pushOBBCollider(bthW.x, bthW.z, cSin, cCos, cCos, -cSin, 1.48, 1.48);

    // Animated red/white striped boom gate arm (lifts automatically when car slows!)
    const gatePivot = new T.Group();
    gatePivot.position.set(5.4, 1.24, 0.2);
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

    // Warning painted strips cleanly ON TOP of raised asphalt deck (fixed buried y=0.12 bug!)
    for (const rz of [-22, -16, -10]) {
      const strip = new T.Mesh(
        new T.PlaneGeometry(20, 0.92).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xf59e0b, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
      );
      strip.position.set(0, 0.175, rz);
      g.add(strip);
    }

    return { group: g, gatePivot, cp };
  }

  // Iconic Egyptian Landmarks
  function buildLandmark(gov) {
    const g = new T.Group();
    g.position.set(gov.x - originX, 0, gov.z - originZ);

    if (gov.landmark === "pyramids") {
      // Great Pyramids of Giza with realistic stepped limestone courses & bump map!
      const pTex = makePyramidTextures(16);
      const sandMat = new T.MeshStandardMaterial({
        map: pTex.map,
        bumpMap: pTex.bump,
        bumpScale: 1.85,
        roughness: 0.90,
        metalness: 0.02,
      });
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
        // Subtle weathered limestone plateau plinth apron
        const basePlinth = new T.Mesh(new T.BoxGeometry(sp.base * 1.06, 5, sp.base * 1.06), sandMat);
        basePlinth.position.set(sp.x, 0.5, sp.z);
        basePlinth.receiveShadow = true;
        g.add(basePlinth);
      });
      // Iconic desert date palms flanking Giza plateau approach!
      [[-95, -60], [-115, -92], [-80, -110], [52, -78], [68, -112]].forEach(([px, pz], idx) => {
        const wx = gov.x + px, wz = gov.z + pz;
        g.add(makeDesertPalm(px, pz, terrainHeight(wx, wz), 1.05 + (idx % 3) * 0.14, wx, wz));
      });
    } else if (gov.landmark === "tower") {
      // Iconic Cairo Tower with authentic diamond-lattice perforated concrete facade!
      const latTex = makeLatticeTex();
      const mat = new T.MeshStandardMaterial({ map: latTex, roughness: 0.65, metalness: 0.18 });
      const topMat = new T.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.55, metalness: 0.25 });
      const shaft = new T.Mesh(new T.CylinderGeometry(8.5, 13.5, 165, 20), mat);
      shaft.position.set(-140, 82, -160);
      shaft.castShadow = true;
      g.add(shaft);
      const lotus = new T.Mesh(new T.CylinderGeometry(16, 8.5, 22, 20), topMat);
      lotus.position.set(-140, 168, -160);
      g.add(lotus);
      const deck = new T.Mesh(new T.CylinderGeometry(18, 17, 4, 20), topMat);
      deck.position.set(-140, 179, -160);
      g.add(deck);
      const mast = new T.Mesh(new T.CylinderGeometry(0.6, 1.4, 30, 8), topMat);
      mast.position.set(-140, 196, -160);
      g.add(mast);
    } else if (gov.landmark === "temple") {
      // Luxor Sandstone Pylon & Twin Obelisks with stepped limestone texture
      const pTex = makePyramidTextures(8);
      const stone = new T.MeshStandardMaterial({ map: pTex.map, bumpMap: pTex.bump, bumpScale: 0.85, roughness: 0.88 });
      for (const px of [-36, 36]) {
        const pylon = new T.Mesh(new T.BoxGeometry(36, 28, 12), stone);
        pylon.position.set(px - 160, 14, -140);
        pylon.castShadow = true;
        g.add(pylon);
      }
      for (const ox of [-24, 24]) {
        const ob = new T.Mesh(new T.CylinderGeometry(1.1, 2.2, 26, 4), stone);
        ob.position.set(ox - 160, 13, -122);
        ob.castShadow = true;
        g.add(ob);
      }
    } else if (gov.landmark === "highdam") {
      const rock = new T.MeshStandardMaterial({ color: 0x766c5f, roughness: 0.94 });
      const dam = new T.Mesh(new T.BoxGeometry(340, 26, 52), rock);
      dam.position.set(0, 12, 260);
      dam.castShadow = true;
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
    activeCircleColliders = [];
    activeOBBColliders = [];
    strobeLights = [];

    const DRAW_DIST = 2800;

    // Build list of world-space guardrail gap zones (gas stations, checkpoints, intersections)
    const isRailGap = (gx, gz) => {
      for (let gi = 0; gi < GOVERNORATES.length; gi++) {
        const gv = GOVERNORATES[gi];
        if (Math.hypot(gx - gv.x, gz - gv.z) < 78) return true;
      }
      for (let gsi = 0; gsi < GAS_STATIONS.length; gsi++) {
        const gs = GAS_STATIONS[gsi];
        if (Math.hypot(gx - gs.roadX, gz - gs.roadZ) < 42) return true;
      }
      for (let cpi = 0; cpi < CHECKPOINTS.length; cpi++) {
        const cp = CHECKPOINTS[cpi];
        if (Math.hypot(gx - cp.x, gz - cp.z) < 26) return true;
      }
      return false;
    };

    // Build realistic multi-part tapered galvanized highway streetlight pole + solid collider!
    const addDetailedStreetPole = (lx, lz, yaw, armDirX, armDirZ) => {
      const grp = new T.Group();
      grp.position.set(lx - originX, 0, lz - originZ);
      grp.rotation.y = yaw;

      // 1. Chamfered concrete pedestal anchor base
      const ped = new T.Mesh(new T.CylinderGeometry(0.32, 0.44, 0.72, 8), concreteMat);
      ped.position.y = 0.36;
      ped.castShadow = true;
      ped.receiveShadow = true;
      grp.add(ped);

      // 2. Bolted steel flange baseplate collar
      const flange = new T.Mesh(new T.CylinderGeometry(0.28, 0.30, 0.14, 8), poleDarkMat);
      flange.position.y = 0.76;
      grp.add(flange);

      // 3. Tapered galvanized octagonal steel shaft
      const shaft = new T.Mesh(new T.CylinderGeometry(0.11, 0.21, 9.0, 10), poleMat);
      shaft.position.y = 5.26;
      shaft.castShadow = true;
      grp.add(shaft);

      // 4. Lower electrical access hatch collar
      const hatch = new T.Mesh(new T.BoxGeometry(0.12, 0.65, 0.36), poleDarkMat);
      hatch.position.set(0, 2.2, 0);
      grp.add(hatch);

      // 5. Angled dual-segment cantilevered gooseneck arm over highway
      const sideSign = (armDirX * Math.cos(yaw) - armDirZ * Math.sin(yaw)) >= 0 ? 1 : -1;
      const armLower = new T.Mesh(new T.CylinderGeometry(0.065, 0.085, 1.9, 8), poleMat);
      armLower.position.set(sideSign * 0.78, 9.85, 0);
      armLower.rotation.z = -sideSign * 1.18;
      armLower.castShadow = true;
      grp.add(armLower);

      const armUpper = new T.Mesh(new T.CylinderGeometry(0.055, 0.068, 2.0, 8), poleMat);
      armUpper.position.set(sideSign * 2.48, 10.35, 0);
      armUpper.rotation.z = -sideSign * 1.44;
      armUpper.castShadow = true;
      grp.add(armUpper);

      // 6. Sculpted dark aluminum cobra-head LED luminaire housing + warm glowing lens
      const headBody = new T.Mesh(new T.BoxGeometry(1.18, 0.22, 0.52), poleDarkMat);
      headBody.position.set(sideSign * 3.45, 10.48, 0);
      headBody.castShadow = true;
      grp.add(headBody);

      const lens = new T.Mesh(new T.BoxGeometry(0.96, 0.08, 0.40), lampGlowMat);
      lens.position.set(sideSign * 3.45, 10.34, 0);
      grp.add(lens);

      streamRoadGroup.add(grp);
      // Register solid cylindrical pole base collision so the Raptor R never passes through!
      pushCircleCollider(lx, lz, 0.48);
    };

    // 1. Stream ultra-crisp Highway chunks + gravel shoulders + smart split guardrails + detailed poles + cat-eye studs!
    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const s = ROAD_SEGMENTS[i];
      const apx = wx - s.ax;
      const apz = wz - s.az;
      const proj = apx * s.ux + apz * s.uz;
      const tStart = Math.max(0, proj - DRAW_DIST);
      const tEnd = Math.min(s.len, proj + DRAW_DIST);
      if (tEnd <= tStart) continue;
      const midT = (tStart + tEnd) * 0.5;
      const mx = s.ax + s.ux * midT;
      const mz = s.az + s.uz * midT;
      if (Math.hypot(wx - mx, wz - mz) > DRAW_DIST + 420) continue;

      const chunkLen = tEnd - tStart;
      // Subtle per-road elevation micro-layering prevents Z-fighting where two highways meet!
      const roadY = 0.14 + (i % 6) * 0.004;

      // Raised desert gravel shoulder embankment under asphalt (38 m wide, zero dune bleed!)
      const shGeo = new T.PlaneGeometry(38, chunkLen);
      shGeo.rotateX(-Math.PI / 2);
      const sh = new T.Mesh(shGeo, shoulderMat);
      sh.position.set(mx - originX, 0.045, mz - originZ);
      sh.rotation.y = s.yaw;
      sh.receiveShadow = true;
      streamRoadGroup.add(sh);

      // Sharp 1024px paved asphalt highway deck (4 lanes, crisp UV ratio!)
      const geo = new T.PlaneGeometry(24, chunkLen);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let vi = 0; vi < uv.count; vi++) {
        uv.setY(vi, uv.getY(vi) * (chunkLen / 30));
      }
      const m = new T.Mesh(geo, roadMat);
      m.position.set(mx - originX, roadY, mz - originZ);
      m.rotation.y = s.yaw;
      m.receiveShadow = true;
      streamRoadGroup.add(m);

      // Smart split W-beam steel guardrails with posts (open gaps at gas stations, checkpoints & junctions!)
      const nearStart = Math.max(tStart, proj - 950);
      const nearEnd = Math.min(tEnd, proj + 950);
      if (nearEnd > nearStart + 10) {
        const RAIL_STEP = 36;
        const firstR = Math.floor(nearStart / RAIL_STEP) * RAIL_STEP;
        for (let t = Math.max(nearStart, firstR); t < nearEnd; t += RAIL_STEP) {
          const tB = Math.min(nearEnd, t + RAIL_STEP);
          const segLen = tB - t;
          if (segLen < 8) continue;
          const rMidT = (t + tB) * 0.5;
          const cx = s.ax + s.ux * rMidT;
          const cz = s.az + s.uz * rMidT;
          if (isRailGap(cx, cz)) continue;
          for (const side of [-12.75, 12.75]) {
            const rx = cx + s.nx * side;
            const rz = cz + s.nz * side;
            const rail = new T.Mesh(new T.BoxGeometry(0.22, 0.36, segLen), railMat);
            rail.position.set(rx - originX, 0.72, rz - originZ);
            rail.rotation.y = s.yaw;
            rail.castShadow = true;
            streamRoadGroup.add(rail);
            // Galvanized steel support posts along guardrail
            for (let pt = -segLen * 0.38; pt <= segLen * 0.38; pt += 12) {
              const ptx = rx + s.ux * pt;
              const ptz = rz + s.uz * pt;
              const rPost = new T.Mesh(new T.BoxGeometry(0.14, 0.92, 0.14), poleDarkMat);
              rPost.position.set(ptx - originX, 0.46, ptz - originZ);
              rPost.rotation.y = s.yaw;
              streamRoadGroup.add(rPost);
            }
            // Register SOLID OBB collider on every guardrail segment!
            pushOBBCollider(rx, rz, s.ux, s.uz, s.nx, s.nz, segLen * 0.5, 0.32);
          }
        }

        // Realistic Tapered Galvanized Desert Highway Streetlight Poles every 90 m
        const firstPost = Math.ceil(nearStart / 90) * 90;
        let idxP = Math.round(firstPost / 90);
        for (let t = firstPost; t < nearEnd; t += 90, idxP++) {
          const px = s.ax + s.ux * t;
          const pz = s.az + s.uz * t;
          if (isRailGap(px, pz)) continue;
          const side = idxP % 2 === 0 ? -13.9 : 13.9;
          const lx = px + s.nx * side;
          const lz = pz + s.nz * side;
          const armSign = side > 0 ? -1 : 1;
          addDetailedStreetPole(lx, lz, s.yaw, s.nx * armSign, s.nz * armSign);
        }

        // Reflective Cat's-Eye road studs (عيون القطط) every 22 m along center median & white edges
        const firstStud = Math.ceil(Math.max(tStart, proj - 460) / 22) * 22;
        const lastStud = Math.min(tEnd, proj + 460);
        for (let t = firstStud; t < lastStud; t += 22) {
          const sx = s.ax + s.ux * t;
          const sz = s.az + s.uz * t;
          const stC = new T.Mesh(new T.BoxGeometry(0.28, 0.06, 0.28), studAmberMat);
          stC.position.set(sx - originX, roadY + 0.03, sz - originZ);
          streamRoadGroup.add(stC);
          for (const es of [-10.9, 10.9]) {
            const stW = new T.Mesh(new T.BoxGeometry(0.22, 0.05, 0.22), studWhiteMat);
            stW.position.set(sx + s.nx * es - originX, roadY + 0.025, sz + s.nz * es - originZ);
            streamRoadGroup.add(stW);
          }
        }
      }
    }

    // 1b. Sculpted Stratified Desert Rock Clusters with SOLID Collision!
    const rockCell = 95;
    const rcX = Math.floor(wx / rockCell);
    const rcZ = Math.floor(wz / rockCell);
    for (let dx = -5; dx <= 5; dx++) {
      for (let dz = -5; dz <= 5; dz++) {
        const cx = rcX + dx;
        const cz = rcZ + dz;
        const seed = hash2(cx * 1.37, cz * 2.13) * 100;
        const rx = (cx + hash2(cx, cz) * 0.85) * rockCell;
        const rz = (cz + hash2(cz, cx) * 0.85) * rockCell;
        if (nearestRoadDist(rx, rz).dist < 28) continue;
        if (isSeaOrLake(rx, rz)) continue;
        const ry = terrainHeight(rx, rz);
        const sc = 1.6 + hash2(rx, rz) * 4.4;

        // Hero weathered limestone boulder
        const rGeo = makeSculptedRockGeo(seed, sc);
        const rMesh = new T.Mesh(rGeo, rockMat);
        rMesh.position.set(rx - originX, ry + sc * 0.22, rz - originZ);
        rMesh.rotation.y = hash2(rz, rx) * Math.PI * 2;
        rMesh.castShadow = true;
        rMesh.receiveShadow = true;
        streamRoadGroup.add(rMesh);
        // Solid rock collider matching sculpted boulder footprint!
        pushCircleCollider(rx, rz, sc * 0.90);

        // 1-2 smaller companion desert rocks embedded around base for natural geological clusters
        const subs = hash2(cx + 9, cz + 4) > 0.35 ? 2 : 1;
        for (let si = 0; si < subs; si++) {
          const sa = hash2(seed, si * 5.2) * Math.PI * 2;
          const sd = sc * (0.95 + hash2(si, seed) * 0.75);
          const sRad = sc * (0.34 + hash2(seed + si, 9.1) * 0.24);
          const sGeo = makeSculptedRockGeo(seed + si * 11.7, sRad);
          const sMesh = new T.Mesh(sGeo, rockMat);
          const sxw = rx + Math.cos(sa) * sd;
          const szw = rz + Math.sin(sa) * sd;
          sMesh.position.set(sxw - originX, terrainHeight(sxw, szw) + sRad * 0.16, szw - originZ);
          sMesh.rotation.y = sa;
          sMesh.castShadow = sRad > 1.3;
          sMesh.receiveShadow = true;
          streamRoadGroup.add(sMesh);
          if (sRad > 1.15) pushCircleCollider(sxw, szw, sRad * 0.85);
        }
      }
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
        // Seamless paved asphalt intersection roundabout disc (eliminates Z-fighting where roads meet!)
        const hub = new T.Mesh(new T.CircleGeometry(30, 32).rotateX(-Math.PI / 2), junctionMat);
        hub.position.set(gov.x - originX, 0.168, gov.z - originZ);
        hub.receiveShadow = true;
        streamRoadGroup.add(hub);

        // City name entrance sign board placed cleanly beside highway on a twin-steel pedestal
        const sign = new T.Mesh(
          new T.BoxGeometry(16, 4.2, 0.45),
          new T.MeshBasicMaterial({ map: makeSignTexture("أهلاً بكم في " + gov.name, gov.capital, "#0b5c34", "#fff") })
        );
        sign.position.set(gov.x - originX, 8.2, gov.z - originZ + 110);
        streamCityGroup.add(sign);
        for (const sx of [-6.4, 6.4]) {
          const sp = new T.Mesh(new T.CylinderGeometry(0.22, 0.26, 7.6, 8), poleDarkMat);
          sp.position.set(gov.x - originX + sx, 3.8, gov.z - originZ + 110);
          streamCityGroup.add(sp);
          pushCircleCollider(gov.x + sx, gov.z + 110, 0.42);
        }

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
    g.fillStyle = "#6e5332";
    g.fill();
    g.strokeStyle = "#d4b47e";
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
    isOffRoad(localX, localZ) {
      return nearestRoadDist(originX + localX, originZ + localZ).dist > 14.5;
    },
    sampleGround(localX, localZ, outObj) {
      const wx = originX + localX;
      const wz = originZ + localZ;
      const rd = nearestRoadDist(wx, wz).dist;
      if (rd < 12.2) {
        // Sit tires dead-flush on the raised 0.14 m asphalt highway deck!
        outObj.y = 0.145;
        outObj.nx = 0;
        outObj.ny = 1;
        outObj.nz = 0;
        outObj.hit = true;
        return outObj;
      }
      if (rd < 18.0) {
        // Smooth blend from highway edge to exact rendered gravel shoulder / sand mesh
        sampleMeshExactHeight(wx, wz, outObj);
        const t = (rd - 12.2) / 5.8;
        outObj.y = 0.145 * (1 - t) + outObj.y * t;
        outObj.nx *= t;
        outObj.nz *= t;
        outObj.ny = Math.sqrt(Math.max(0.01, 1 - outObj.nx * outObj.nx - outObj.nz * outObj.nz));
        outObj.hit = true;
        return outObj;
      }
      return sampleMeshExactHeight(wx, wz, outObj);
    },
    // Solid multi-point bumper collision: buildings (AABB), poles/rocks/columns (Circle), guardrails/pumps/booths/barriers (OBB)
    resolveCollisions(carPos, vel, fwdDir) {
      const fX = fwdDir ? fwdDir.x : 0;
      const fZ = fwdDir ? fwdDir.z : 1;
      // Front & rear bumper test circles along the 5.9 m Raptor R chassis!
      const pts = fwdDir ? [
        { ox: fX * 1.55, oz: fZ * 1.55, r: 1.25 },
        { ox: -fX * 1.55, oz: -fZ * 1.55, r: 1.25 },
      ] : [
        { ox: 0, oz: 0, r: 1.85 },
      ];
      let hit = null;

      const pushOut = (nx, nz, pen) => {
        carPos.x += nx * pen;
        carPos.z += nz * pen;
        const vn = vel.x * nx + vel.z * nz;
        if (vn < 0) {
          vel.x -= 1.38 * vn * nx;
          vel.z -= 1.38 * vn * nz;
          vel.multiplyScalar(0.76);
        }
        hit = { nx, nz };
      };

      for (let iter = 0; iter < 2; iter++) {
        for (let pi = 0; pi < pts.length; pi++) {
          const p = pts[pi];
          const wx = originX + carPos.x + p.ox;
          const wz = originZ + carPos.z + p.oz;
          const rad = p.r;

          // 1. Governorate apartment/tower blocks (AABB)
          for (let i = 0; i < activeColliders.length; i++) {
            const c = activeColliders[i];
            const cx = Math.max(c.minX, Math.min(c.maxX, wx));
            const cz = Math.max(c.minZ, Math.min(c.maxZ, wz));
            const dx = wx - cx;
            const dz = wz - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 < rad * rad) {
              const d = Math.sqrt(d2) || 0.01;
              pushOut(dx / d, dz / d, rad - d);
            }
          }

          // 2. Streetlight poles, sculpted desert rocks, gas canopy columns, pylons, checkpoint posts (Circle)
          for (let i = 0; i < activeCircleColliders.length; i++) {
            const c = activeCircleColliders[i];
            const dx = wx - c.x;
            const dz = wz - c.z;
            const sumR = rad + c.r;
            const d2 = dx * dx + dz * dz;
            if (d2 < sumR * sumR) {
              const d = Math.sqrt(d2) || 0.01;
              pushOut(dx / d, dz / d, sumR - d);
            }
          }

          // 3. Guardrails, gas shop, fuel pump islands, checkpoint booths & jersey barriers (Oriented Box OBB)
          for (let i = 0; i < activeOBBColliders.length; i++) {
            const o = activeOBBColliders[i];
            const relX = wx - o.cx;
            const relZ = wz - o.cz;
            const u = relX * o.ux + relZ * o.uz;
            const v = relX * o.nx + relZ * o.nz;
            const cu = Math.max(-o.halfLen, Math.min(o.halfLen, u));
            const cv = Math.max(-o.halfWid, Math.min(o.halfWid, v));
            const du = u - cu;
            const dv = v - cv;
            const d2 = du * du + dv * dv;
            if (d2 < rad * rad) {
              const d = Math.sqrt(d2) || 0.001;
              let lnx = du / d;
              let lnz = dv / d;
              if (d < 0.005) {
                if (o.halfLen - Math.abs(u) < o.halfWid - Math.abs(v)) {
                  lnx = u >= 0 ? 1 : -1; lnz = 0;
                } else {
                  lnx = 0; lnz = v >= 0 ? 1 : -1;
                }
              }
              pushOut(lnx * o.ux + lnz * o.nx, lnx * o.uz + lnz * o.nz, rad - d);
            }
          }
        }
      }

      // World border clamping (1,220 km × 1,100 km)
      const wxC = originX + carPos.x;
      const wzC = originZ + carPos.z;
      if (wxC < WORLD_MIN_X + 100) { carPos.x += WORLD_MIN_X + 100 - wxC; vel.x = Math.abs(vel.x) * 0.4; }
      if (wxC > WORLD_MAX_X - 100) { carPos.x -= wxC - (WORLD_MAX_X - 100); vel.x = -Math.abs(vel.x) * 0.4; }
      if (wzC < WORLD_MIN_Z + 100) { carPos.z += WORLD_MIN_Z + 100 - wzC; vel.z = Math.abs(vel.z) * 0.4; }
      if (wzC > WORLD_MAX_Z - 100) { carPos.z -= wzC - (WORLD_MAX_Z - 100); vel.z = -Math.abs(vel.z) * 0.4; }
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

      // Rebuild terrain patch when moving > 70 m for tight crisp precision
      if (Math.hypot(wx - lastTerrainX, wz - lastTerrainZ) > 70) {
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
