/*
  COVER 3D — enveloppe en satin, médaillon doré et carte qui sort de l'écran.
  Tout est dessiné en direct avec Three.js (three.min.js) : aucune image nécessaire.
  Réglages rapides dans l'objet LOOK ci-dessous.
*/
(function () {
  "use strict";

  const LOOK = {
    satin: 0x4c0a17,        // couleur du satin (même bordeaux que les autres pages)
    satinSheen: 0xb8344f,   // reflet du satin
    lining: 0xc9a466,       // doublure champagne à l'intérieur des rabats
    gold: 0xdcb36a,
    monogram: ["H", "Y"],   // initiales du médaillon
    duration: 5.4,          // durée de l'ouverture (secondes)
    fov: 38                 // plus grand = effet 3D plus prononcé
  };

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // Générateur pseudo-aléatoire stable (mêmes plis à chaque visite).
  function random(seed) {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }

  function create(section, config) {
    const THREE = window.THREE;
    const canvas = section.querySelector("#coverCanvas");
    if (!THREE || !canvas) return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch (error) {
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1d0408);
    const H = 10;                       // hauteur visible en unités 3D
    const camera = new THREE.PerspectiveCamera(LOOK.fov, 0.5, 0.1, 100);
    const DIST = H / 2 / Math.tan((LOOK.fov / 2 * Math.PI) / 180);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- Studio de reflets (pour l'or et le satin) ---------- */
    function buildEnvironment() {
      const env = new THREE.Scene();
      env.background = new THREE.Color(0x24100d);
      const panel = (color, power, w, h, x, y, z) => {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(x, y, z);
        mesh.lookAt(0, 0, 0);
        env.add(mesh);
      };
      panel(0xfff2da, 5.5, 7, 5, -6, 7, 6);
      panel(0xffd9a0, 2.6, 3, 10, 9, 1, 3);
      panel(0xff9aa6, 0.9, 8, 3, -8, -5, 2);
      panel(0xffe7bd, 1.8, 12, 2, 0, -8, 6);
      panel(0xffffff, 1.2, 4, 4, 2, 3, 10);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const texture = pmrem.fromScene(env, 0.035).texture;
      pmrem.dispose();
      return texture;
    }
    scene.environment = buildEnvironment();

    /* ---------- Lumières ---------- */
    scene.add(new THREE.HemisphereLight(0xffdfd6, 0x1a0307, 0.55));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3);
    key.position.set(-5, 7, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -7; key.shadow.camera.right = 7;
    key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
    key.shadow.radius = 6;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff8f9f, 0.7);
    rim.position.set(7, -2, 4);
    scene.add(rim);
    const sweep = new THREE.PointLight(0xffd7a8, 9, 12, 1.6);
    scene.add(sweep);
    const innerGlow = new THREE.PointLight(0xffd694, 0, 18, 1.4);
    innerGlow.position.set(0, 0, 0.8);
    scene.add(innerGlow);

    /* ---------- Textures dessinées ---------- */
    function canvasTexture(w, h, draw, color = true) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      draw(c.getContext("2d"), w, h);
      const t = new THREE.CanvasTexture(c);
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    }

    // Grain tissé très fin du satin.
    const weave = canvasTexture(256, 256, (g, w, h) => {
      const rnd = random(7);
      g.fillStyle = "#808080";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        const v = 100 + Math.floor(rnd() * 60);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(rnd() * w, rnd() * h, 7 + rnd() * 22, 1);
      }
    }, false);
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
    weave.repeat.set(2.2, 2.2);

    /* ---------- Matériaux ---------- */
    const satinMaterial = (rotation) => new THREE.MeshPhysicalMaterial({
      color: LOOK.satin,
      roughness: 0.4,
      metalness: 0.08,
      sheen: 0.65,
      sheenColor: new THREE.Color(LOOK.satinSheen),
      sheenRoughness: 0.34,
      anisotropy: 0.7,
      anisotropyRotation: rotation,
      bumpMap: weave,
      bumpScale: 0.35,
      envMapIntensity: 0.55,
      side: THREE.FrontSide
    });
    const liningMaterial = new THREE.MeshStandardMaterial({
      color: LOOK.lining, roughness: 0.36, metalness: 0.72, bumpMap: weave, bumpScale: 0.5, side: THREE.BackSide
    });
    const gold = new THREE.MeshStandardMaterial({ color: LOOK.gold, metalness: 1, roughness: 0.26, envMapIntensity: 1.9, emissive: 0x4a2c08, emissiveIntensity: 0.55 });
    const thread = new THREE.MeshStandardMaterial({ color: 0xe3bd7c, metalness: 0.92, roughness: 0.33, envMapIntensity: 1.35 });
    const pearl = new THREE.MeshPhysicalMaterial({
      color: 0xf6e9da, roughness: 0.2, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08,
      iridescence: 0.55, iridescenceIOR: 1.35, envMapIntensity: 1.2
    });

    /* ---------- État dépendant de la taille de l'écran ---------- */
    let W = 5;                          // largeur visible
    let centerY = -0.2;
    let world = null;                   // tout ce qui est reconstruit au redimensionnement
    let flaps = [], medallion, card, backdrop, halo, rings = [], medW = 2, medH = 2.5;

    // Relief du tissu : plis froncés qui convergent vers le médaillon + drapé large.
    function drape(x, y) {
      const dx = x, dy = y - centerY;
      const r = Math.hypot(dx, dy * 0.82);
      const a = Math.atan2(dy, dx);
      const gather = smooth(0.35, 1.5, r) * Math.exp(-Math.max(0, r - 1.4) / 2.1);
      const pleat =
        Math.sin(a * 17 + 2.3 * Math.sin(a * 5 + 1.3) + r * 0.35) * 0.62 +
        Math.sin(a * 29 - 1.7 * Math.sin(a * 3) - r * 0.6) * 0.26;
      const ridge = Math.sign(pleat) * Math.pow(Math.abs(pleat), 1.25);
      const broad =
        Math.sin(x * 1.25 + Math.sin(y * 0.8) * 1.6) * 0.055 +
        Math.sin(y * 1.1 - x * 0.7 + 2.0) * 0.04;
      return ridge * gather * 0.15 + broad * smooth(0.8, 2.4, r);
    }

    /* Un rabat = un triangle de tissu très subdivisé, accroché à un bord de l'écran. */
    function buildFlap(def) {
      const [apex, b, c] = def.points;
      const NU = 110, NV = 130;
      const pos = [], uv = [], index = [];
      const cross = (b[0] - apex[0]) * (c[1] - apex[1]) - (b[1] - apex[1]) * (c[0] - apex[0]);
      const p1 = cross > 0 ? b : c, p2 = cross > 0 ? c : b;
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        for (let j = 0; j <= NV; j++) {
          const v = j / NV;
          const x = lerp(apex[0], lerp(p1[0], p2[0], v), u);
          const y = lerp(apex[1], lerp(p1[1], p2[1], v), u);
          // Ourlet légèrement roulé sur les deux bords libres.
          const edge = Math.min(v, 1 - v);
          const hem = (1 - smooth(0, 0.045, edge)) * 0.035;
          pos.push(x - def.hinge[0], y - def.hinge[1], drape(x, y) + hem);
          uv.push(x / 5, y / 5);
        }
      }
      for (let i = 0; i < NU; i++) {
        for (let j = 0; j < NV; j++) {
          const q = i * (NV + 1) + j;
          index.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(index);
      geo.computeVertexNormals();
      geo.computeTangents();

      const group = new THREE.Group();
      group.position.set(def.hinge[0], def.hinge[1], def.z);
      const front = new THREE.Mesh(geo, satinMaterial(def.rotation));
      front.castShadow = front.receiveShadow = true;
      const back = new THREE.Mesh(geo, liningMaterial);
      group.add(front, back);

      // Liserés dorés le long des deux bords libres.
      [p1, p2].forEach((corner) => {
        [[0.0, 0.036], [0.13, 0.012], [0.25, 0.006]].forEach(([inset, radius]) => {
          const pts = [];
          const other = corner === p1 ? p2 : p1;
          for (let k = 0; k <= 90; k++) {
            const u = k / 90;
            const x = lerp(apex[0], lerp(corner[0], other[0], inset * 0.32), u);
            const y = lerp(apex[1], lerp(corner[1], other[1], inset * 0.32), u);
            pts.push(new THREE.Vector3(x - def.hinge[0], y - def.hinge[1], drape(x, y) + 0.045));
          }
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, radius, 8), gold);
          tube.castShadow = true;
          group.add(tube);
        });
      });

      world.add(group);
      return { group, def };
    }

    /* ---------- Broderie en fil d'or (à partir de tracés SVG) ---------- */
    function pathToStrokes(d) {
      const tokens = d.match(/[MCQVZ]|-?\d+(\.\d+)?/g);
      const strokes = [];
      let i = 0, cur = [0, 0], start = [0, 0], line = null, cmd = "";
      const num = () => parseFloat(tokens[i++]);
      const point = () => [num(), num()];
      while (i < tokens.length) {
        if (/[MCQVZ]/.test(tokens[i])) cmd = tokens[i++];
        if (cmd === "M") {
          cur = start = point();
          line = [cur];
          strokes.push(line);
        } else if (cmd === "C" || cmd === "Q") {
          const p0 = cur, p1 = point(), p2 = point(), p3 = cmd === "C" ? point() : p2;
          for (let k = 1; k <= 18; k++) {
            const t = k / 18, m = 1 - t;
            line.push([0, 1].map((n) => cmd === "C"
              ? m * m * m * p0[n] + 3 * m * m * t * p1[n] + 3 * m * t * t * p2[n] + t * t * t * p3[n]
              : m * m * p0[n] + 2 * m * t * p1[n] + t * t * p2[n]));
          }
          cur = p3;
        } else if (cmd === "V") {
          const y = num();
          for (let k = 1; k <= 18; k++) line.push([cur[0], lerp(cur[1], y, k / 18)]);
          cur = [cur[0], y];
        } else if (cmd === "Z") {
          line.push(start);
          cur = start;
          cmd = "";
        }
      }
      return strokes;
    }

    function embroider(flap, paths, place, radius, beads) {
      const { hinge } = flap.def;
      const to3D = ([sx, sy]) => {
        const [x, y] = place(sx, sy);
        return new THREE.Vector3(x - hinge[0], y - hinge[1], drape(x, y) + 0.05);
      };
      paths.forEach((d) => pathToStrokes(d).forEach((stroke) => {
        const pts = stroke.map(to3D);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, radius, 7), thread);
        tube.castShadow = true;
        flap.group.add(tube);
      }));
      beads.forEach(([sx, sy, size]) => {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 14), pearl);
        bead.position.copy(to3D([sx, sy]));
        bead.position.z += size * 0.4;
        bead.castShadow = true;
        flap.group.add(bead);
      });
    }

    const CREST = [
      "M70 7 C57 18 57 31 70 43 C83 31 83 18 70 7Z",
      "M70 39 C52 27 35 37 42 54 C49 68 62 63 70 51 C78 63 91 68 98 54 C105 37 88 27 70 39Z",
      "M70 52 C54 65 54 82 70 97 C86 82 86 65 70 52Z",
      "M70 93 C55 97 51 108 70 115 C89 108 85 97 70 93Z",
      "M43 54 C27 49 17 57 22 69 C28 78 39 72 49 62",
      "M97 54 C113 49 123 57 118 69 C112 78 101 72 91 62",
      "M50 43 Q70 31 90 43",
      "M51 79 Q70 91 89 79"
    ];
    const SPRIG = [
      "M7 214 C36 173 41 139 56 108 C72 76 102 54 125 9",
      "M39 164 C8 147 4 124 19 111 C45 118 51 141 39 164Z",
      "M57 125 C24 111 23 85 44 74 C68 88 72 109 57 125Z",
      "M83 83 C61 58 73 35 96 32 C111 54 105 73 83 83Z",
      "M22 191 C49 172 74 181 75 202 C54 220 34 212 22 191Z",
      "M51 149 C77 130 99 141 98 161 C76 177 58 166 51 149Z",
      "M100 57 C96 29 119 14 138 27 C139 49 122 62 100 57Z"
    ];

    /* ---------- Médaillon ovale en or, perles et monogramme en relief ---------- */
    function ovalShape(rx, ry, scallops, depth) {
      const shape = new THREE.Shape();
      const N = 360;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const s = 1 + (scallops ? depth * (Math.pow(Math.abs(Math.sin((a * scallops) / 2)), 0.6) - 0.5) : 0);
        const x = Math.cos(a) * rx * s, y = Math.sin(a) * ry * s;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      return shape;
    }

    function ovalRing(rx, ry, radius, z) {
      const pts = [];
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, z));
      }
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, radius, 16, true), gold);
      mesh.castShadow = true;
      return mesh;
    }

    // Dessine le monogramme (utilisé à la fois pour la couleur, le métal et le relief).
    function monogramArt(g, w, h, ink) {
      g.fillStyle = ink;
      g.strokeStyle = ink;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const [first, second] = LOOK.monogram;
      g.font = `${w * 0.5}px "Pinyon Script", cursive`;
      g.fillText(first, w * 0.34, h * 0.45);
      g.fillText(second, w * 0.68, h * 0.57);
      g.font = `italic ${w * 0.15}px "Cormorant Garamond", serif`;
      g.fillText("&", w * 0.52, h * 0.515);
      const star = (x, y, r) => {
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2, k = i % 2 ? r * 0.5 : r;
          g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
        }
        g.closePath();
        g.fill();
      };
      star(w * 0.5, h * 0.17, w * 0.05);
      star(w * 0.5, h * 0.84, w * 0.032);
      g.lineWidth = w * 0.006;
      [[0.17, 1], [0.84, -1]].forEach(([y, dir]) => {
        [-1, 1].forEach((side) => {
          g.beginPath();
          g.moveTo(w * 0.5 + side * w * 0.08, h * y);
          g.quadraticCurveTo(w * 0.5 + side * w * 0.17, h * (y - 0.03 * dir), w * 0.5 + side * w * 0.25, h * (y + 0.015 * dir));
          g.stroke();
        });
      });
    }

    function normalMapFrom(w, h, strength, draw) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      draw(g, w, h);
      const src = g.getImageData(0, 0, w, h).data;
      let height = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) height[i] = src[i * 4] / 255;
      // Flou en boîte (2 passes) pour arrondir les lettres.
      for (let pass = 0; pass < 3; pass++) {
        const next = new Float32Array(w * h);
        for (let y = 2; y < h - 2; y++) {
          for (let x = 2; x < w - 2; x++) {
            let sum = 0;
            for (let k = -2; k <= 2; k++) sum += height[y * w + x + k] + height[(y + k) * w + x];
            next[y * w + x] = sum / 10;
          }
        }
        height = next;
      }
      const out = g.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const dx = (height[y * w + Math.min(w - 1, x + 1)] - height[y * w + Math.max(0, x - 1)]) * strength;
          const dy = (height[Math.min(h - 1, y + 1) * w + x] - height[Math.max(0, y - 1) * w + x]) * strength;
          const len = Math.hypot(dx, dy, 1);
          out.data[i * 4] = (-dx / len * 0.5 + 0.5) * 255;
          out.data[i * 4 + 1] = (dy / len * 0.5 + 0.5) * 255;
          out.data[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255;
          out.data[i * 4 + 3] = 255;
        }
      }
      g.putImageData(out, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.anisotropy = 8;
      return t;
    }

    function buildMedallion() {
      const group = new THREE.Group();
      const rx = medW / 2, ry = medH / 2;
      const extrude = (shape, depth, bevel, z) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 4
        });
        const mesh = new THREE.Mesh(geo, gold);
        mesh.position.z = z;
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
      };
      group.add(extrude(ovalShape(rx * 1.06, ry * 1.05, 26, 0.09), 0.07, 0.035, 0));
      group.add(extrude(ovalShape(rx * 0.95, ry * 0.95, 0, 0), 0.08, 0.05, 0.07));
      group.add(ovalRing(rx * 0.93, ry * 0.935, 0.05, 0.21));
      group.add(ovalRing(rx * 0.745, ry * 0.77, 0.032, 0.23));

      // Couronne de perles.
      const count = 46;
      const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(rx * 0.056, 20, 14), pearl, count);
      const m = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        m.makeTranslation(Math.cos(a) * rx * 0.838, Math.sin(a) * ry * 0.853, 0.23);
        pearls.setMatrixAt(i, m);
      }
      pearls.castShadow = true;
      group.add(pearls);

      // Face bombée en émail ivoire avec lettres d'or en relief.
      const frx = rx * 0.73, fry = ry * 0.755;
      const TW = 512, TH = Math.round(512 * (fry / frx));
      const colorMap = canvasTexture(TW, TH, (g, w, h) => {
        const bg = g.createRadialGradient(w * 0.38, h * 0.3, 10, w * 0.5, h * 0.5, h * 0.62);
        bg.addColorStop(0, "#fffaf0");
        bg.addColorStop(0.65, "#f1e2cc");
        bg.addColorStop(1, "#c9ac84");
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        const ink = g.createLinearGradient(0, h * 0.2, w, h * 0.8);
        ["#8a5a22", "#d4a757", "#7a4c1c", "#c2923f", "#7d5020"].forEach((col, i) => ink.addColorStop(i / 4, col));
        g.shadowColor = "rgba(80,45,15,.4)";
        g.shadowBlur = 7;
        g.shadowOffsetY = 4;
        monogramArt(g, w, h, ink);
      });
      const metalMap = canvasTexture(TW, TH, (g, w, h) => {
        g.fillStyle = "#000";
        g.fillRect(0, 0, w, h);
        monogramArt(g, w, h, "#fff");
      }, false);
      const normalMap = normalMapFrom(TW, TH, 9, (g, w, h) => monogramArt(g, w, h, "#fff"));

      const rings = 40, segments = 128;
      const pos = [], uv = [], index = [];
      for (let i = 0; i <= rings; i++) {
        const r = i / rings;
        for (let j = 0; j <= segments; j++) {
          const a = (j / segments) * Math.PI * 2;
          const x = Math.cos(a) * r, y = Math.sin(a) * r;
          pos.push(x * frx, y * fry, Math.sqrt(Math.max(0, 1 - r * r * 0.92)) * 0.2);
          uv.push(x * 0.5 + 0.5, y * 0.5 + 0.5);
        }
      }
      for (let i = 0; i < rings; i++) {
        for (let j = 0; j < segments; j++) {
          const q = i * (segments + 1) + j;
          index.push(q, q + segments + 1, q + 1, q + 1, q + segments + 1, q + segments + 2);
        }
      }
      const faceGeo = new THREE.BufferGeometry();
      faceGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      faceGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      faceGeo.setIndex(index);
      faceGeo.computeVertexNormals();
      const face = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({
        map: colorMap, metalnessMap: metalMap, metalness: 0.75, roughness: 0.32, normalMap,
        clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.8,
        emissive: 0xffffff, emissiveMap: colorMap, emissiveIntensity: 0.07
      }));
      face.position.z = 0.17;
      group.add(face);

      group.position.set(0, centerY, 0.52);
      world.add(group);
      return group;
    }

    /* ---------- Carte d'invitation (forme d'arche) ---------- */
    function archPoints(w, h, inset = 0) {
      const x = w / 2 - inset, bottom = -h / 2 + inset, top = h / 2 - inset;
      const spring = top - x * 0.92;
      const pts = [new THREE.Vector2(-x, bottom), new THREE.Vector2(x, bottom), new THREE.Vector2(x, spring)];
      const curve = (p0, p1, p2, p3) => new THREE.CubicBezierCurve(p0, p1, p2, p3).getPoints(30).slice(1);
      const V = (a, b) => new THREE.Vector2(a, b);
      pts.push(...curve(V(x, spring), V(x, spring + x * 0.55), V(x * 0.28, top - x * 0.26), V(0, top)));
      pts.push(...curve(V(0, top), V(-x * 0.28, top - x * 0.26), V(-x, spring + x * 0.55), V(-x, spring)));
      return pts;
    }

    function drawCard(g, w, h) {
      const paper = g.createRadialGradient(w * 0.5, h * 0.34, 20, w * 0.5, h * 0.5, h * 0.7);
      paper.addColorStop(0, "#fffcf5");
      paper.addColorStop(0.7, "#f6ebd8");
      paper.addColorStop(1, "#e6d2b0");
      g.fillStyle = paper;
      g.fillRect(0, 0, w, h);
      const rnd = random(21);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = rnd() > 0.5 ? "rgba(150,110,60,.07)" : "rgba(255,255,255,.35)";
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1);
      }
      const foil = g.createLinearGradient(0, 0, w, h * 0.3);
      ["#8c611f", "#c99d4b", "#8a5c1d", "#b98b38", "#825519"].forEach((c, i) => foil.addColorStop(i / 4, c));
      g.textAlign = "center";
      g.textBaseline = "middle";
      const text = (value, y, font, fill, spacing) => {
        g.font = font;
        g.fillStyle = fill;
        if ("letterSpacing" in g) g.letterSpacing = spacing || "0px";
        // Réduit la police si le texte dépasse la carte.
        const size = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]);
        const width = g.measureText(value).width;
        if (width > w * 0.82) g.font = font.replace(/(\d+(\.\d+)?)px/, `${size * (w * 0.82) / width}px`);
        g.fillText(value, w / 2, y);
        if ("letterSpacing" in g) g.letterSpacing = "0px";
      };
      const star = (y, r) => {
        g.save();
        g.translate(w / 2, y);
        g.strokeStyle = foil;
        g.lineWidth = 2.4;
        [0, Math.PI / 4].forEach((a) => { g.save(); g.rotate(a); g.strokeRect(-r, -r, r * 2, r * 2); g.restore(); });
        g.beginPath(); g.arc(0, 0, r * 0.35, 0, Math.PI * 2); g.fillStyle = foil; g.fill();
        g.restore();
      };
      const rule = (y) => {
        const grd = g.createLinearGradient(w * 0.2, 0, w * 0.8, 0);
        grd.addColorStop(0, "rgba(170,125,55,0)");
        grd.addColorStop(0.5, "rgba(170,125,55,1)");
        grd.addColorStop(1, "rgba(170,125,55,0)");
        g.fillStyle = grd;
        g.fillRect(w * 0.2, y, w * 0.6, 2);
      };
      star(h * 0.145, w * 0.032);
      text("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", h * 0.255, `${w * 0.082}px "Amiri Quran", "Amiri", serif`, "#4c0f1c");
      rule(h * 0.335);
      text(`${LOOK.monogram[0]} & ${LOOK.monogram[1]}`, h * 0.485, `${w * 0.24}px "Pinyon Script", cursive`, foil);
      rule(h * 0.615);
      text("A DAY TO REMEMBER", h * 0.685, `${w * 0.043}px "Marcellus", serif`, "#6b2531", "4px");
      text("A LOVE TO CELEBRATE", h * 0.728, `${w * 0.043}px "Marcellus", serif`, "#6b2531", "4px");
      if (config.dateLabel) text(config.dateLabel, h * 0.815, `italic 500 ${w * 0.062}px "Cormorant Garamond", serif`, "#8a6129");
      star(h * 0.895, w * 0.018);
    }

    function buildCard() {
      const cw = Math.min(W * 0.66, 3.6);
      const ch = Math.min(H * 0.56, cw * 1.72);
      const group = new THREE.Group();
      const shape = new THREE.Shape(archPoints(cw, ch));
      const slab = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }),
        gold);
      slab.castShadow = true;
      group.add(slab);
      const faceGeo = new THREE.ShapeGeometry(new THREE.Shape(archPoints(cw, ch, 0.015)));
      const p = faceGeo.attributes.position, uv = faceGeo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / cw + 0.5, p.getY(i) / ch + 0.5);
      const texture = canvasTexture(1024, Math.round((1024 * ch) / cw), drawCard);
      const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
      face.position.z = 0.095;
      group.add(face);
      [[0.14, 0.017], [0.22, 0.007]].forEach(([inset, radius]) => {
        const pts = archPoints(cw, ch, inset).map((v) => new THREE.Vector3(v.x, v.y, 0.11));
        const path = new THREE.CurvePath();
        pts.forEach((a, i) => path.add(new THREE.LineCurve3(a, pts[(i + 1) % pts.length])));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 600, radius, 8, true), gold));
      });
      world.add(group);
      return group;
    }

    // Fond intérieur : velours bordeaux, halo et rosaces dorées.
    function buildBackdrop() {
      const texture = canvasTexture(512, 1024, (g, w, h) => {
        const bg = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * 0.55);
        bg.addColorStop(0, "#8a2a36");
        bg.addColorStop(0.45, "#4a0d19");
        bg.addColorStop(1, "#1d0408");
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(232,196,126,.2)";
        g.lineWidth = 1.2;
        for (let y = 0; y <= h; y += 64) {
          for (let x = 0; x <= w; x += 64) {
            [0, Math.PI / 4].forEach((a) => {
              g.save(); g.translate(x, y); g.rotate(a); g.strokeRect(-22, -22, 44, 44); g.restore();
            });
          }
        }
      });
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(W * 2.4, H * 2.4),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
      mesh.position.z = -3.2;
      world.add(mesh);
      return mesh;
    }

    /* ---------- Pétales et paillettes d'or ---------- */
    const PETALS = 54, FLAKES = 260;
    const rnd = random(99);
    const petalGeo = new THREE.PlaneGeometry(0.34, 0.42, 8, 10);
    {
      const p = petalGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const t = (y + 0.21) / 0.42;
        const width = Math.sin(Math.PI * Math.pow(clamp(t, 0.02, 0.98), 0.75)) * 1.05;
        p.setX(i, x * width);
        p.setZ(i, x * x * 2.6 + Math.sin(t * Math.PI) * 0.07);
      }
      petalGeo.computeVertexNormals();
    }
    const petals = new THREE.InstancedMesh(petalGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }), PETALS);
    const petalColors = [0x8e1530, 0xa92a42, 0x6c0c22, 0xd9808a, 0xf0c8bc];
    const petalData = [];
    for (let i = 0; i < PETALS; i++) {
      petals.setColorAt(i, new THREE.Color(petalColors[i % petalColors.length]));
      petalData.push({
        a: rnd() * Math.PI * 2, speed: 1.2 + rnd() * 3.4, vz: 1.4 + rnd() * 5.2, delay: rnd() * 0.5,
        spin: (rnd() - 0.5) * 6, phase: rnd() * 6.28, size: 0.6 + rnd() * 0.75
      });
    }
    petals.frustumCulled = false;
    petals.visible = false;
    scene.add(petals);

    const flakeData = [];
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
    for (let i = 0; i < FLAKES; i++) {
      flakeData.push({ a: rnd() * Math.PI * 2, speed: 0.4 + rnd() * 3.6, vz: rnd() * 5, delay: rnd() * 0.9, phase: rnd() * 6.28 });
    }
    const sprite = canvasTexture(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, "rgba(255,252,230,1)");
      grd.addColorStop(0.22, "rgba(255,218,140,.95)");
      grd.addColorStop(1, "rgba(255,190,90,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
    });
    const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({
      map: sprite, size: 0.13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    flakes.frustumCulled = false;
    scene.add(flakes);

    const dummy = new THREE.Object3D();
    function updateParticles(t, openTime) {
      const pos = flakeGeo.attributes.position;
      petals.visible = openTime > 1.0;
      flakeData.forEach((f, i) => {
        const age = openTime - 1.0 - f.delay;
        if (age > 0) {
          const travel = (1 - Math.exp(-age * 1.1)) / 1.1;
          pos.setXYZ(i,
            Math.cos(f.a) * f.speed * travel + Math.sin(t * 1.3 + f.phase) * 0.08,
            centerY + Math.sin(f.a) * f.speed * travel * 1.4 - age * age * 0.09,
            0.4 + f.vz * travel);
        } else if (i < 80) {
          // Avant l'ouverture : quelques poussières d'or flottent devant l'enveloppe.
          const x = (((i * 0.6180339) % 1) - 0.5) * W;
          const y = ((((i * 0.381966 + t * 0.012 * (1 + (i % 3))) % 1) + 1) % 1 - 0.5) * H;
          pos.setXYZ(i, x + Math.sin(t * 0.5 + f.phase) * 0.2, y, 0.9 + (i % 5) * 0.25);
        } else {
          pos.setXYZ(i, 0, 0, -50);
        }
      });
      pos.needsUpdate = true;
      flakes.material.size = openTime > 0 ? 0.13 : 0.075 + Math.sin(t * 2.4) * 0.012;

      petalData.forEach((p, i) => {
        const age = openTime - 1.05 - p.delay;
        if (age <= 0) {
          dummy.scale.setScalar(0);
        } else {
          const travel = (1 - Math.exp(-age * 0.85)) / 0.85;
          dummy.position.set(
            Math.cos(p.a) * p.speed * travel + Math.sin(age * 2 + p.phase) * 0.18,
            centerY + Math.sin(p.a) * p.speed * travel * 1.25 - age * age * 0.17,
            0.3 + p.vz * travel);
          dummy.rotation.set(p.phase + age * p.spin, p.phase * 2 + age * p.spin * 0.6, p.a + age);
          dummy.scale.setScalar(p.size * smooth(0, 0.25, age));
        }
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      });
      petals.instanceMatrix.needsUpdate = true;
    }

    /* ---------- Construction / reconstruction ---------- */
    function build() {
      if (world) {
        scene.remove(world);
        const shared = new Set([liningMaterial, gold, thread, pearl]);
        world.traverse((o) => {
          o.geometry?.dispose();
          if (o.material && !shared.has(o.material)) {
            o.material.map?.dispose();
            o.material.dispose();
          }
        });
      }
      world = new THREE.Group();
      scene.add(world);
      centerY = -0.2;
      medW = clamp(W * 0.44, 1.8, 2.5);
      medH = medW * 1.24;

      const x = W / 2 + 0.45, y = H / 2 + 0.35, cy = centerY;
      const defs = [
        { name: "left",   z: 0.00, hinge: [-x, 0], rotation: 1.1, points: [[0.16, cy], [-x, y], [-x, -y]] },
        { name: "right",  z: 0.012, hinge: [x, 0], rotation: -1.1, points: [[-0.16, cy], [x, -y], [x, y]] },
        { name: "bottom", z: 0.085, hinge: [0, -y], rotation: 0.5, points: [[0, cy + 0.35], [-x, -y], [x, -y]] },
        { name: "top",    z: 0.17, hinge: [0, y], rotation: -0.5, points: [[0, cy - 0.5], [x, y], [-x, y]] }
      ];
      flaps = defs.map(buildFlap);
      const byName = Object.fromEntries(flaps.map((f) => [f.def.name, f]));

      // Quel rabat est visible (le plus haut) à cet endroit ? Sert à accrocher les décors au bon tissu.
      const sideOf = (p, a, b) => (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
      const inTri = (p, [a, b, c]) => {
        const d1 = sideOf(p, a, b), d2 = sideOf(p, b, c), d3 = sideOf(p, c, a);
        return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
      };
      const stack = [byName.top, byName.bottom, byName.right, byName.left];
      const owner = (x, y) => stack.find((f) => inTri([x, y], f.def.points)) || byName.left;
      const at = (f, x, y, lift) => new THREE.Vector3(x - f.def.hinge[0], y - f.def.hinge[1], drape(x, y) + lift);

      // Cordon d'or tout autour de l'enveloppe, avec une rangée de perles.
      const beadGeo = new THREE.SphereGeometry(0.034, 12, 10);
      function traceFrame(a, b, radius, spacing) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const N = Math.max(2, Math.round(len / 0.04));
        const pts = [];
        for (let k = 0; k <= N; k++) pts.push([lerp(a[0], b[0], k / N), lerp(a[1], b[1], k / N)]);
        let run = [pts[0]], who = owner(pts[0][0], pts[0][1]);
        const flush = () => {
          if (run.length < 2) return;
          const curve = new THREE.CatmullRomCurve3(run.map(([x, y]) => at(who, x, y, 0.05)));
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, run.length, radius, 8), gold);
          tube.castShadow = true;
          who.group.add(tube);
        };
        for (let k = 1; k <= N; k++) {
          const o = owner(pts[k][0], pts[k][1]);
          run.push(pts[k]);
          if (o !== who) { flush(); run = [pts[k]]; who = o; }
        }
        flush();
        if (spacing) {
          const n = Math.round(len / spacing);
          for (let k = 1; k < n; k++) {
            const x = lerp(a[0], b[0], k / n), y = lerp(a[1], b[1], k / n), o = owner(x, y);
            const bead = new THREE.Mesh(beadGeo, pearl);
            bead.position.copy(at(o, x, y, 0.075));
            o.group.add(bead);
          }
        }
      }
      [[0.24, 0.02, 0.34], [0.4, 0.008, 0]].forEach(([m, radius, spacing]) => {
        const fx = W / 2 - m, fy = H / 2 - m;
        traceFrame([-fx, -fy], [-fx, fy], radius, spacing);
        traceFrame([-fx, fy], [fx, fy], radius, spacing);
        traceFrame([fx, fy], [fx, -fy], radius, spacing);
        traceFrame([fx, -fy], [-fx, -fy], radius, spacing);
      });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        const x = sx * (W / 2 - 0.24), y = sy * (H / 2 - 0.24), o = owner(x, y);
        const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), pearl);
        jewel.position.copy(at(o, x, y, 0.09));
        jewel.castShadow = true;
        o.group.add(jewel);
      });

      // Sequins et étoiles d'or brodés sur le satin : ils scintillent quand le téléphone bouge.
      {
        const star = new THREE.Shape();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.018 : 0.08;
          if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r); else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        const discGeo = new THREE.CircleGeometry(0.028, 12), starGeo = new THREE.ShapeGeometry(star);
        const sequinMat = new THREE.MeshStandardMaterial({ color: 0xf0cf86, metalness: 1, roughness: 0.18, envMapIntensity: 1.6, side: THREE.DoubleSide });
        const rs = random(5), buckets = new Map(flaps.map((f) => [f, { discs: [], stars: [] }]));
        for (let tries = 0, placed = 0; placed < 105 && tries < 3000; tries++) {
          const x = (rs() - 0.5) * W, y = (rs() - 0.5) * H, r = rs();
          if (Math.hypot(x, (y - cy) * 0.85) < medW * 0.95) continue;
          if (Math.abs(x) > W / 2 - 0.5 || Math.abs(y) > H / 2 - 0.5) continue;
          if (Math.abs(x) < 1.0 && y > H / 2 - 2) continue;
          if (y < -H / 2 + 2.2 && Math.abs(x) > W / 2 - 1.7) continue;
          buckets.get(owner(x, y))[r < 0.32 ? "stars" : "discs"].push([x, y, r]);
          placed++;
        }
        const tmp = new THREE.Object3D();
        buckets.forEach((bucket, f) => {
          [[bucket.discs, discGeo], [bucket.stars, starGeo]].forEach(([list, geo]) => {
            if (!list.length) return;
            const mesh = new THREE.InstancedMesh(geo, sequinMat, list.length);
            list.forEach(([x, y, r], i) => {
              tmp.position.copy(at(f, x, y, 0.045));
              tmp.rotation.set((r - 0.5) * 0.9, (rs() - 0.5) * 0.9, r * 6);
              tmp.scale.setScalar(0.55 + r * 0.7);
              tmp.updateMatrix();
              mesh.setMatrixAt(i, tmp.matrix);
            });
            f.group.add(mesh);
          });
        });
      }

      // Emblème brodé en haut.
      const crestW = Math.min(W * 0.3, 1.6), s = crestW / 140;
      const crestTop = H / 2 - 0.55;
      embroider(byName.top, CREST, (sx, sy) => [(sx - 70) * s, crestTop - (sy - 7) * s], 0.017,
        [[70, 54, 0.07], [70, 7, 0.04], [22, 69, 0.035], [118, 69, 0.035], [70, 115, 0.035]]);

      // Bouquets brodés dans les coins du bas.
      const sw = Math.min(W * 0.27, 1.45) / 140;
      [-1, 1].forEach((side) => {
        embroider(byName.bottom, SPRIG,
          (sx, sy) => [side * (W / 2 - 0.2 - sx * sw), -H / 2 + 0.25 + (220 - sy) * sw], 0.014,
          [[127, 17, 0.07], [42, 177, 0.05], [72, 115, 0.04], [105, 76, 0.04]]);
      });

      medallion = buildMedallion();
      card = buildCard();
      backdrop = buildBackdrop();

      // Halo doré derrière le médaillon + anneaux qui pulsent pour inviter à toucher.
      const haloTexture = canvasTexture(512, 512, (g, w, h) => {
        const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        glow.addColorStop(0, "rgba(255,226,160,.75)");
        glow.addColorStop(0.28, "rgba(255,206,130,.3)");
        glow.addColorStop(0.62, "rgba(230,150,90,.1)");
        glow.addColorStop(1, "rgba(230,150,90,0)");
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);
        g.translate(w / 2, h / 2);
        for (let i = 0; i < 28; i++) {
          g.save();
          g.rotate((i / 28) * Math.PI * 2);
          const ray = g.createLinearGradient(0, 0, w / 2, 0);
          ray.addColorStop(0.1, "rgba(255,230,170,.0)");
          ray.addColorStop(0.35, i % 2 ? "rgba(255,226,160,.10)" : "rgba(255,226,160,.2)");
          ray.addColorStop(1, "rgba(255,226,160,0)");
          g.fillStyle = ray;
          g.beginPath();
          g.moveTo(0, -3); g.lineTo(w / 2, -(i % 2 ? 9 : 16)); g.lineTo(w / 2, i % 2 ? 9 : 16); g.lineTo(0, 3);
          g.fill();
          g.restore();
        }
      });
      halo = new THREE.Mesh(new THREE.PlaneGeometry(medW * 4.8, medW * 4.8),
        new THREE.MeshBasicMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.position.set(0, centerY, 0.45);
      world.add(halo);

      const ringTexture = canvasTexture(256, 256, (g, w) => {
        const ring = g.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w / 2);
        ring.addColorStop(0, "rgba(255,226,160,0)");
        ring.addColorStop(0.62, "rgba(255,226,160,.95)");
        ring.addColorStop(0.7, "rgba(255,240,200,1)");
        ring.addColorStop(1, "rgba(255,226,160,0)");
        g.fillStyle = ring;
        g.fillRect(0, 0, w, w);
      });
      rings = [0, 1].map(() => {
        const ring = new THREE.Mesh(new THREE.PlaneGeometry(medW * 1.1, medW * 1.1),
          new THREE.MeshBasicMaterial({ map: ringTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        ring.position.set(0, centerY, 0.6);
        world.add(ring);
        return ring;
      });

      // Position de la zone cliquable et du texte « TAP TO OPEN ».
      const unit = section.clientHeight / H;
      section.style.setProperty("--seal-y", `${(H / 2 - centerY) * unit}px`);
      section.style.setProperty("--seal-w", `${medW * unit * 1.12}px`);
      section.style.setProperty("--seal-h", `${medH * unit * 1.12}px`);
    }

    /* ---------- Animation ---------- */
    let openStart = null, doneCallback = null, forcedTime = null;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    function frame(now) {
      const t = now / 1000;
      const openTime = forcedTime !== null ? forcedTime : openStart === null ? 0 : t - openStart;
      const calm = reducedMotion ? 0 : 1;

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      const settle = 1 - smooth(0.2, 1.4, openTime) * 0.5;
      const push = smooth(0.35, 3.4, openTime) * 1.1;   // la caméra avance : tout vient vers vous
      camera.position.set(
        (Math.sin(t * 0.45) * 0.5 * calm + pointer.x * 1.7) * settle,
        (Math.cos(t * 0.33) * 0.34 * calm - pointer.y * 1.2) * settle,
        DIST - push);
      camera.lookAt(0, 0, 0);

      sweep.position.set(Math.sin(t * 0.7) * W * 0.55, 1.2 + Math.cos(t * 0.53) * 2.2, 2.6);

      // 1) le médaillon se détache et pivote vers vous, 2) il s'envole.
      const press = Math.sin(clamp(openTime / 0.28, 0, 1) * Math.PI) * 0.08;
      const lift = easeInOut(clamp((openTime - 0.2) / 1.0, 0, 1));
      const leave = easeInOut(clamp((openTime - 1.05) / 0.75, 0, 1));
      const idle = (1 - lift) * calm;
      medallion.position.set(0, centerY + Math.sin(t * 1.3) * 0.05 * idle + leave * 6.2, 0.95 + lift * 2.0 + leave * 1.2);
      medallion.rotation.set(
        Math.sin(t * 0.8) * 0.07 * idle - leave * 0.8,
        Math.sin(t * 0.62) * 0.13 * idle + Math.sin(lift * Math.PI) * 0.75,
        0);
      medallion.scale.setScalar((1 - press) * (1 - leave * 0.35));
      medallion.visible = leave < 0.999;

      // Les rabats s'ouvrent un par un, vers le spectateur.
      const timing = { top: 0.85, left: 1.2, right: 1.28, bottom: 1.5 };
      flaps.forEach(({ group, def }) => {
        const k = easeInOut(clamp((openTime - timing[def.name]) / 1.65, 0, 1));
        const angle = k * 2.75;
        const bulge = Math.sin(clamp(k, 0, 1) * Math.PI);
        group.position.z = def.z + bulge * 2.2;          // le rabat sort vers l'écran pendant qu'il s'ouvre
        group.scale.setScalar(1 + bulge * 0.1);
        group.rotation.set(0, 0, 0);
        if (def.name === "top") group.rotation.x = -angle;
        if (def.name === "bottom") group.rotation.x = angle;
        if (def.name === "left") group.rotation.y = -angle;
        if (def.name === "right") group.rotation.y = angle;
        group.visible = k < 0.995;
      });

      // La carte monte et sort de l'écran.
      const rise = easeOut(clamp((openTime - 1.7) / 2.1, 0, 1));
      card.visible = openTime > 0.8;
      card.position.set(0, lerp(-0.9, 0.05, rise) + Math.sin(t * 1.1) * 0.035 * rise, lerp(-1.1, 2.7, rise));
      card.rotation.set(lerp(0.5, 0, rise), lerp(-0.75, 0, rise) + Math.sin(t * 0.7) * 0.05 * rise, 0);
      card.scale.setScalar(lerp(0.82, 1, rise));

      const calmGlow = 1 - smooth(0, 0.35, openTime);
      halo.material.opacity = (0.26 + 0.07 * Math.sin(t * 1.7)) * calmGlow + smooth(0.25, 0.8, openTime) * (1 - smooth(0.8, 2.4, openTime)) * 0.5;
      halo.scale.setScalar(1 + smooth(0.2, 2.2, openTime) * 0.9);
      halo.rotation.z = t * 0.07;
      rings.forEach((ring, i) => {
        const a = (t * 0.5 + i * 0.5) % 1;
        ring.scale.set(1 + a * 1.0, (1 + a * 1.0) * 1.24, 1);
        ring.material.opacity = (1 - a) * (1 - a) * 0.75 * calmGlow;
      });

      innerGlow.intensity = smooth(0.9, 2.0, openTime) * (1 - smooth(2.6, 3.8, openTime)) * 22;

      updateParticles(t, openTime);
      renderer.render(scene, camera);

      if (openStart !== null && openTime >= LOOK.duration && doneCallback) {
        const done = doneCallback;
        doneCallback = null;
        done();
      }
    }

    let running = false, onScreen = true, ready = false, raf = 0;
    function loop(now) {
      if (!running) return;
      frame(now);
      raf = requestAnimationFrame(loop);
    }
    function refresh() {
      const should = ready && onScreen && !document.hidden && forcedTime === null;
      if (should && !running) { running = true; raf = requestAnimationFrame(loop); }
      if (!should && running) { running = false; cancelAnimationFrame(raf); }
    }

    let lastW = 0, lastH = 0;
    function resize() {
      const w = section.clientWidth, h = section.clientHeight;
      if (!w || !h || (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2)) return false;
      lastW = w; lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      W = H * camera.aspect;
      return true;
    }

    // Parallaxe : souris, doigt, ou inclinaison du téléphone.
    section.addEventListener("pointermove", (e) => {
      const box = section.getBoundingClientRect();
      pointer.tx = clamp(((e.clientX - box.left) / box.width - 0.5) * 2, -1, 1);
      pointer.ty = clamp(((e.clientY - box.top) / box.height - 0.5) * 2, -1, 1);
    }, { passive: true });
    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma === null || e.beta === null) return;
      pointer.tx = clamp(e.gamma / 25, -1, 1);
      pointer.ty = clamp((e.beta - 45) / 35, -1, 1);
    }, { passive: true });

    document.addEventListener("visibilitychange", refresh);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        onScreen = entries[0].isIntersecting;
        refresh();
      }).observe(section);
    }
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (ready && resize()) { build(); frame(performance.now()); } }, 180);
    });

    // Attend les polices avant de dessiner le monogramme et la carte.
    const fonts = document.fonts
      ? Promise.race([
          Promise.all([
            document.fonts.load('100px "Pinyon Script"'),
            document.fonts.load('italic 40px "Cormorant Garamond"'),
            document.fonts.load('italic 500 40px "Cormorant Garamond"'),
            document.fonts.load('40px "Marcellus"'),
            document.fonts.load('40px "Amiri Quran"', "بسم")
          ]),
          new Promise((resolve) => setTimeout(resolve, 2500))
        ]).catch(() => {})
      : Promise.resolve();

    let queued = false;
    const readyPromise = fonts.then(() => {
      resize();
      build();
      ready = true;
      frame(performance.now());
      section.classList.add("is-3d-ready");
      refresh();
      if (queued) openStart = performance.now() / 1000;
    });

    return {
      ready: readyPromise,
      open(callback) {
        try {
          if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
            DeviceOrientationEvent.requestPermission().catch(() => {});
          }
        } catch (error) { /* sans importance */ }
        doneCallback = callback;
        if (ready) openStart = performance.now() / 1000;
        else queued = true;
      },
      reset() {
        openStart = null;
        doneCallback = null;
        queued = false;
      },
      // Outil de prévisualisation : affiche un instant précis de l'ouverture.
      renderAt(openTime, clock = 0) {
        forcedTime = openTime;
        refresh();
        frame(clock * 1000);
      }
    };
  }

  window.Cover3D = { create, duration: LOOK.duration };
})();
