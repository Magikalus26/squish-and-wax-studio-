import * as THREE from 'three';

/**
 * Catalogue complet des objets de Squish & Wax Studio.
 * 3 comportements du cœur mou :
 *  - 'slow-rise' : mousse à mémoire de forme (retour très lent 5–7s, linéaire sans rebond)
 *  - 'taba'      : gel silicone bonbon translucide (aplatissement + gonflement latéral + jiggle)
 *  - 'plastic'   : beurre & cire (déformation 100% permanente + bourrelets de matière)
 */
export const OBJECT_CATALOG = [
  // Squishies (Mousse Slow-Rise & Gel Taba)
  {
    id: 'squishy-cloud',
    category: 'squishy',
    name: 'Nuage Kawaii',
    shortName: 'Nuage Mousse',
    subtitle: 'Nuage Kawaii • Mousse Slow-Rise',
    swatch: '#a8ecd6',
    mode: 'slow-rise',
    shavingColor: '#a8ecd6',
    waxDipColor: '#ff9ec2', // glaçage fraise contrastant sur menthe
  },
  {
    id: 'squishy-paw',
    category: 'squishy',
    name: 'Patte Taba',
    shortName: 'Patte Taba',
    subtitle: 'Patte de Chat • Gel Taba',
    swatch: '#ff9ec4',
    mode: 'taba',
    shavingColor: '#ff9ec4',
    waxDipColor: '#bda5f5', // cire lavande sur gel sakura
  },
  {
    id: 'squishy-mochi',
    category: 'squishy',
    name: 'Mochi Gel',
    shortName: 'Mochi Taba',
    subtitle: 'Mochi Bonbon • Gel Taba',
    swatch: '#ffb78a',
    mode: 'taba',
    shavingColor: '#ffb78a',
    waxDipColor: '#8be0cb', // cire menthe glacée sur gel pêche bonbon
  },
  {
    id: 'squishy-strawberry',
    category: 'squishy',
    name: 'Fraise Dodue',
    shortName: 'Fraise Mousse',
    subtitle: 'Fraise Dodue • Mousse Slow-Rise',
    swatch: '#ff9fa6',
    mode: 'slow-rise',
    shavingColor: '#ffbfa3',
    waxDipColor: '#fff1bf', // cire vanille crémeuse sur fraise
  },

  // Beurre (100% plastique permanent)
  {
    id: 'butter-block',
    category: 'butter',
    name: 'Motte de Beurre',
    shortName: 'Motte Douce',
    subtitle: 'Motte de Beurre • Plastique',
    swatch: '#fff0b3',
    mode: 'plastic',
    materialKind: 'butter',
    shavingColor: '#fff1b8',
    waxDipColor: '#f5a9c4', // cire rose poudré sur beurre
  },
  {
    id: 'butter-salted',
    category: 'butter',
    name: 'Beurre Demi-Sel',
    shortName: 'Demi-Sel',
    subtitle: 'Beurre Demi-Sel • Plastique',
    swatch: '#fae28e',
    mode: 'plastic',
    materialKind: 'butter',
    shavingColor: '#fce696',
    waxDipColor: '#98cff7', // cire bleu ciel sur beurre salé
  },

  // Cire (100% plastique permanent + sceau)
  {
    id: 'wax-lavender',
    category: 'wax',
    name: 'Galet Lavande',
    shortName: 'Lavande',
    subtitle: 'Galet de Cire • Lavande',
    swatch: '#c8b3f5',
    mode: 'plastic',
    materialKind: 'wax',
    shavingColor: '#cbb7f6',
    waxDipColor: '#ffdf9e', // enrobage miel doré
  },
  {
    id: 'wax-sky',
    category: 'wax',
    name: 'Galet Bleu Ciel',
    shortName: 'Bleu Ciel',
    subtitle: 'Galet de Cire • Bleu Ciel',
    swatch: '#9ad4f7',
    mode: 'plastic',
    materialKind: 'wax',
    shavingColor: '#9fd7f8',
    waxDipColor: '#f7adc9', // enrobage rose fraise
  },
  {
    id: 'wax-marbled',
    category: 'wax',
    name: 'Cire Marbrée',
    shortName: 'Marbrée',
    subtitle: 'Bloc de Cire • Caramel Marbré',
    swatch: '#d69868',
    mode: 'plastic',
    materialKind: 'wax',
    shavingColor: '#dfb086',
    waxDipColor: '#c4aef2', // enrobage lavande douce
  },
];

/**
 * Construit un cube subdivisé soudé (sans aucune couture / fissure lors des déformations).
 * Pour segs = 16 : 3072 triangles, 1538 sommets uniques.
 * Pour segs = 18 : 3888 triangles, 1946 sommets uniques.
 */
function createWeldedUnitCube(segs = 16) {
  const vertexMap = new Map();
  const positions = [];
  const indices = [];

  const getVertex = (ix, iy, iz) => {
    const key = `${ix},${iy},${iz}`;
    let idx = vertexMap.get(key);
    if (idx === undefined) {
      idx = positions.length / 3;
      vertexMap.set(key, idx);
      positions.push(
        (ix / segs) * 2 - 1,
        (iy / segs) * 2 - 1,
        (iz / segs) * 2 - 1
      );
    }
    return idx;
  };

  const addFace = (coordFn) => {
    for (let v = 0; v < segs; v++) {
      for (let u = 0; u < segs; u++) {
        const a = getVertex(...coordFn(u, v));
        const b = getVertex(...coordFn(u + 1, v));
        const c = getVertex(...coordFn(u + 1, v + 1));
        const d = getVertex(...coordFn(u, v + 1));
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  };

  addFace((u, v) => [u, v, segs]);
  addFace((u, v) => [segs - u, v, 0]);
  addFace((u, v) => [segs, v, segs - u]);
  addFace((u, v) => [0, v, u]);
  addFace((u, v) => [u, segs, segs - v]);
  addFace((u, v) => [u, 0, v]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Projection sphérique uniforme d'un point de cube unitaire.
 */
function cubeToSphere(x, y, z) {
  const x2 = x * x;
  const y2 = y * y;
  const z2 = z * z;
  return [
    x * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3)),
    y * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3)),
    z * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3)),
  ];
}

/**
 * Applique des coordonnées UV continues (sans couture) + remet le bas exact à y = 0.
 */
function finalizeDeformableGeometry(geo, uvScale = 0.42) {
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  geo.translate(0, -minY + 0.004, 0);

  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = (x + y * 0.55) * uvScale + 0.5;
    uvs[i * 2 + 1] = (z + y * 0.45) * uvScale + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Construit un pavé arrondi soudé (beurre / bloc de cire).
 */
function createRoundedBoxGeometry(sx, sy, sz, radius, segs = 16) {
  const geo = createWeldedUnitCube(segs);
  const pos = geo.attributes.position;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const r = Math.min(radius, hx * 0.8, hy * 0.8, hz * 0.8);
  const ix = hx - r;
  const iy = hy - r;
  const iz = hz - r;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i) * hx;
    const py = pos.getY(i) * hy;
    const pz = pos.getZ(i) * hz;

    const cx = Math.max(-ix, Math.min(ix, px));
    const cy = Math.max(-iy, Math.min(iy, py));
    const cz = Math.max(-iz, Math.min(iz, pz));

    let dx = px - cx;
    let dy = py - cy;
    let dz = pz - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      const s = r / len;
      dx *= s;
      dy *= s;
      dz *= s;
    }

    pos.setXYZ(i, cx + dx, cy + dy, cz + dz);
  }

  return finalizeDeformableGeometry(geo, 0.48);
}

/**
 * Crée un visage kawaii (petits yeux noirs brillants + joues roses + sourire discret).
 */
function createKawaiiFaceAttachments(config) {
  const attachments = [];
  const {
    eyeSpacing = 0.27,
    eyeY = 0.56,
    eyeZ = 0.66,
    eyeRadius = 0.068,
    cheekOffset = 0.16,
    cheekY = 0.47,
    smileY = 0.47,
  } = config;

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: '#251a18',
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: '#ff96b2',
    roughness: 0.65,
    transparent: true,
    opacity: 0.72,
  });

  const buildEye = (side) => {
    const group = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 14, 12), eyeMat);
    ball.scale.set(1, 1.08, 0.72);
    group.add(ball);

    const spec = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.34, 8, 8), sparkleMat);
    spec.position.set(side * eyeRadius * 0.22, eyeRadius * 0.28, eyeRadius * 0.58);
    group.add(spec);

    const specSmall = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.16, 6, 6), sparkleMat);
    specSmall.position.set(-side * eyeRadius * 0.2, -eyeRadius * 0.18, eyeRadius * 0.62);
    group.add(specSmall);

    return group;
  };

  for (const side of [-1, 1]) {
    attachments.push({
      object: buildEye(side),
      anchorPos: new THREE.Vector3(side * eyeSpacing, eyeY, eyeZ),
      surfacePush: 0.012,
      alignToNormal: true,
    });

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 1.05, 12, 10), cheekMat);
    cheek.scale.set(1.35, 0.72, 0.38);
    attachments.push({
      object: cheek,
      anchorPos: new THREE.Vector3(side * (eyeSpacing + cheekOffset), cheekY, eyeZ - 0.04),
      surfacePush: 0.008,
      alignToNormal: true,
    });
  }

  const smileGeo = new THREE.TorusGeometry(eyeRadius * 1.05, eyeRadius * 0.2, 8, 16, Math.PI * 0.78);
  const smile = new THREE.Mesh(smileGeo, eyeMat);
  smile.rotation.z = Math.PI + Math.PI * 0.11;
  attachments.push({
    object: smile,
    anchorPos: new THREE.Vector3(0, smileY, eyeZ + 0.03),
    surfacePush: 0.015,
    alignToNormal: true,
  });

  return attachments;
}

/**
 * Texture procédurale de cire marbrée caramel / crème (sans coutures).
 */
function createMarbledWaxTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const palette = [
    [255, 241, 223],
    [241, 203, 163],
    [216, 154, 106],
    [186, 120, 78],
  ];

  const samplePalette = (t) => {
    const clamped = Math.max(0, Math.min(1, t)) * (palette.length - 1);
    const i = Math.min(palette.length - 2, Math.floor(clamped));
    const f = clamped - i;
    const a = palette[i];
    const b = palette[i + 1];
    return [
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
      a[2] + (b[2] - a[2]) * f,
    ];
  };

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const warp1 = Math.sin(nx * 2 + Math.cos(ny * 2.5) * 1.4) * 1.25;
      const warp2 = Math.cos(ny * 3 - Math.sin(nx * 1.8) * 1.6) * 0.85;
      const swirl = Math.sin(nx * 1.5 + ny * 1.2 + warp1 + warp2);
      const veins = Math.pow(Math.abs(Math.sin((nx * 2.2 - ny * 1.7 + warp1 * 1.4) * 1.3)), 0.65);
      const t = 0.5 + 0.35 * swirl + 0.25 * (veins - 0.5);

      const [r, g, b] = samplePalette(t);
      const idx = (y * size + x) * 4;
      d[idx] = r;
      d[idx + 1] = g;
      d[idx + 2] = b;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Texture douce avec petites graines pastel pour la Fraise Dodue.
 */
function createStrawberryTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#ffd0b8');
  grad.addColorStop(0.55, '#ffb4a6');
  grad.addColorStop(1, '#ff9aa8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 245, 214, 0.82)';
  const cols = 14;
  const rows = 14;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const jitterX = (r % 2) * (size / cols) * 0.5;
      const x = (c * (size / cols) + jitterX + 12) % size;
      const y = (r + 0.5) * (size / rows);
      ctx.beginPath();
      ctx.ellipse(x, y, 3.2, 5.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

/**
 * Texture beurre demi-sel avec minuscules éclats de fleur de sel.
 */
function createSaltedButterTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fce79c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1.2 + Math.random() * 2.2;
    ctx.fillStyle = 'rgba(255, 253, 244, 0.78)';
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

// --- Constructeurs d'objets individuels ---

function buildSquishyCloud() {
  const geo = createWeldedUnitCube(16); // 3072 triangles
  const pos = geo.attributes.position;

  const puffs = [
    { x: 0.0, y: 0.36, z: 0.0, r: 0.78 },
    { x: -0.58, y: 0.10, z: 0.04, r: 0.58 },
    { x: 0.58, y: 0.12, z: -0.02, r: 0.58 },
    { x: -0.28, y: 0.24, z: 0.28, r: 0.50 },
    { x: 0.28, y: 0.22, z: -0.25, r: 0.50 },
  ];

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    const dx = sx * 1.28;
    const dy = sy * 0.88;
    const dz = sz * 0.92;

    let radiusBoost = 0;
    for (const p of puffs) {
      const dot = (dx * p.x + dy * p.y + dz * p.z) / (Math.hypot(dx, dy, dz) * Math.max(0.001, Math.hypot(p.x, p.y, p.z)));
      const lobe = Math.pow(Math.max(0, dot), 3.2) * p.r * 0.42;
      radiusBoost += lobe;
    }

    let x = dx * (0.94 + radiusBoost);
    let y = dy * (0.92 + radiusBoost * 0.85);
    let z = dz * (0.9 + radiusBoost * 0.65);

    if (y < -0.44) {
      y = -0.44 + (y + 0.44) * 0.22;
    }

    pos.setXYZ(i, x, y, z);
  }

  finalizeDeformableGeometry(geo, 0.35);

  // Aspect mousse veloutée mate/douce (Slow-Rise)
  const material = new THREE.MeshPhysicalMaterial({
    color: '#a8ecd6',
    roughness: 0.46,
    metalness: 0.0,
    transmission: 0.14,
    thickness: 1.2,
    ior: 1.35,
    attenuationColor: new THREE.Color('#7de0c2'),
    attenuationDistance: 1.6,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ffffff'),
    sheenRoughness: 0.55,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.27,
    eyeY: 0.58,
    eyeZ: 0.86,
    eyeRadius: 0.072,
    cheekOffset: 0.18,
    cheekY: 0.48,
    smileY: 0.49,
  });

  return { mesh, attachments };
}

/**
 * Patte de Chat — Mode TABA SQUISHY (silicone gel bonbon brillant et translucide).
 */
function buildSquishyPaw() {
  const geo = createWeldedUnitCube(16); // 3072 triangles
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const baseColor = new THREE.Color('#ffdce8');
  const beanColor = new THREE.Color('#ff6fa2');
  const tmpColor = new THREE.Color();

  const beans = [
    { x: -0.62, z: -0.34, rx: 0.26, rz: 0.29, h: 0.22 },
    { x: -0.22, z: -0.56, rx: 0.26, rz: 0.30, h: 0.24 },
    { x: 0.22, z: -0.56, rx: 0.26, rz: 0.30, h: 0.24 },
    { x: 0.62, z: -0.34, rx: 0.26, rz: 0.29, h: 0.22 },
  ];
  const palm = { x: 0.0, z: 0.22, rx: 0.56, rz: 0.44, h: 0.23 };

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));

    let x = sx * 1.18;
    let y = sy * 0.54;
    let z = sz * 1.08;

    const frontFactor = Math.max(0, -sz);
    x *= 1 + frontFactor * 0.06;

    if (y < -0.28) {
      y = -0.28 + (y + 0.28) * 0.2;
    }

    let padWeight = 0;
    if (sy > 0.02) {
      const topMask = Math.min(1, sy * 2.2);

      for (const b of beans) {
        const nx = (x - b.x) / b.rx;
        const nz = (z - b.z) / b.rz;
        const d2 = nx * nx + nz * nz;
        const bump = Math.exp(-d2 * 1.65) * topMask;
        y += bump * b.h;
        padWeight = Math.max(padWeight, bump);
      }

      const px = (x - palm.x) / palm.rx;
      const pz = (z - palm.z - Math.abs(px) * 0.14) / palm.rz;
      const pd2 = px * px + pz * pz;
      const palmBump = Math.exp(-pd2 * 1.75) * topMask;
      y += palmBump * palm.h;
      padWeight = Math.max(padWeight, palmBump);
    }

    pos.setXYZ(i, x, y, z);

    const colorMix = THREE.MathUtils.smoothstep(padWeight, 0.22, 0.6);
    tmpColor.copy(baseColor).lerp(beanColor, colorMix);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  finalizeDeformableGeometry(geo, 0.42);

  // Matériau Taba Squishy : gel silicone bonbon ultra brillant et translucide
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.66,
    thickness: 1.45,
    ior: 1.44,
    attenuationColor: new THREE.Color('#ff84b2'),
    attenuationDistance: 1.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    sheen: 0.25,
    sheenColor: new THREE.Color('#fff0f6'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.22,
    eyeY: 0.36,
    eyeZ: 1.02,
    eyeRadius: 0.056,
    cheekOffset: 0.14,
    cheekY: 0.30,
    smileY: 0.31,
  });

  return { mesh, attachments };
}

/**
 * Mochi Bonbon — Mode TABA SQUISHY (gelée pêche-mangue bonbon rebondissante).
 */
function buildSquishyMochi() {
  const geo = createWeldedUnitCube(16); // 3072 triangles
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));

    // Forme de mochi / bonbon gelée très dodu et rebondi
    const squash = 1.0 + (1.0 - sy * sy) * 0.14;
    let x = sx * 1.12 * squash;
    let z = sz * 1.06 * squash;
    let y = sy * 0.74;

    if (y < -0.44) {
      y = -0.44 + (y + 0.44) * 0.16;
    }

    pos.setXYZ(i, x, y, z);
  }

  finalizeDeformableGeometry(geo, 0.42);

  // Gel bonbon pêche translucide brillant
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffcab0',
    roughness: 0.07,
    metalness: 0.0,
    transmission: 0.74,
    thickness: 1.55,
    ior: 1.45,
    attenuationColor: new THREE.Color('#ff8c5a'),
    attenuationDistance: 1.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    sheen: 0.2,
    sheenColor: new THREE.Color('#fff5ea'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.26,
    eyeY: 0.58,
    eyeZ: 1.06,
    eyeRadius: 0.068,
    cheekOffset: 0.17,
    cheekY: 0.49,
    smileY: 0.50,
  });

  return { mesh, attachments };
}

function buildSquishyStrawberry() {
  const geo = createWeldedUnitCube(16); // 3072 triangles
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));

    const t = sy * 0.5 + 0.5;
    const profile = 0.72 + Math.sin(t * Math.PI * 0.88 + 0.22) * 0.44 - Math.pow(t, 2.6) * 0.28;

    let x = sx * profile * 1.05;
    let z = sz * profile * 1.05;
    let y = sy * 0.94;

    if (y < -0.62) {
      y = -0.62 + (y + 0.62) * 0.24;
    }

    pos.setXYZ(i, x, y, z);
  }

  finalizeDeformableGeometry(geo, 0.44);

  const material = new THREE.MeshPhysicalMaterial({
    map: createStrawberryTexture(),
    color: '#ffffff',
    roughness: 0.46,
    metalness: 0.0,
    transmission: 0.14,
    thickness: 1.15,
    ior: 1.35,
    attenuationColor: new THREE.Color('#ff9d8a'),
    attenuationDistance: 1.5,
    clearcoat: 0.1,
    clearcoatRoughness: 0.42,
    sheen: 0.4,
    sheenColor: new THREE.Color('#fff0ea'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.25,
    eyeY: 0.72,
    eyeZ: 0.96,
    eyeRadius: 0.068,
    cheekOffset: 0.17,
    cheekY: 0.62,
    smileY: 0.63,
  });

  const crownGroup = new THREE.Group();
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: '#8ee0b5',
    roughness: 0.44,
    clearcoat: 0.12,
  });

  const leafGeo = new THREE.SphereGeometry(0.18, 10, 8);
  leafGeo.scale(1.65, 0.28, 0.72);
  for (let k = 0; k < 5; k++) {
    const angle = (k / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(angle) * 0.22, -0.02, Math.sin(angle) * 0.22);
    leaf.rotation.y = -angle;
    leaf.rotation.z = -0.26;
    leaf.castShadow = true;
    crownGroup.add(leaf);
  }

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.22, 10), leafMat);
  stem.position.y = 0.09;
  stem.rotation.z = 0.12;
  stem.castShadow = true;
  crownGroup.add(stem);

  geo.computeBoundingBox();
  const topY = geo.boundingBox.max.y;
  attachments.push({
    object: crownGroup,
    anchorPos: new THREE.Vector3(0, topY, 0),
    surfacePush: 0.01,
    alignToNormal: true,
    upAlign: true,
  });

  return { mesh, attachments };
}

function buildButterBlock() {
  const geo = createRoundedBoxGeometry(2.12, 0.92, 1.36, 0.14, 16); // 3072 triangles

  const material = new THREE.MeshPhysicalMaterial({
    color: '#fff0b3',
    roughness: 0.25,
    metalness: 0.0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.34,
    sheen: 0.2,
    sheenColor: new THREE.Color('#fffbe8'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, attachments: [] };
}

function buildButterSalted() {
  const geo = createWeldedUnitCube(16); // 3072 triangles
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    let x = sx * 1.18;
    let z = sz * 0.92;
    let y = sy * 0.62;

    if (y < -0.34) {
      y = -0.34 + (y + 0.34) * 0.16;
    } else if (y > 0.24) {
      y = 0.24 + (y - 0.24) * 0.72;
    }

    pos.setXYZ(i, x, y, z);
  }
  finalizeDeformableGeometry(geo, 0.55);

  const material = new THREE.MeshPhysicalMaterial({
    map: createSaltedButterTexture(),
    color: '#ffffff',
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.3,
    sheen: 0.18,
    sheenColor: new THREE.Color('#fffbe6'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, attachments: [] };
}

function buildWaxPuck(hexColor) {
  const geo = createWeldedUnitCube(18); // 3888 triangles
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));

    const rHoriz = Math.hypot(sx, sz);
    const edgeSoft = 1.0 + Math.sin(Math.atan2(sz, sx) * 3.0) * 0.015;
    let x = sx * 1.06 * edgeSoft;
    let z = sz * 1.06 * edgeSoft;
    let y = sy * 0.42;

    if (y < -0.22) {
      y = -0.22 + (y + 0.22) * 0.14;
    } else if (y > 0.18) {
      y = 0.18 + (y - 0.18) * (0.76 - rHoriz * 0.08);
    }

    pos.setXYZ(i, x, y, z);
  }

  finalizeDeformableGeometry(geo, 0.48);

  const material = new THREE.MeshPhysicalMaterial({
    color: hexColor,
    roughness: 0.15,
    metalness: 0.0,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
    ior: 1.48,
    sheen: 0.22,
    sheenColor: new THREE.Color('#ffffff'),
    sheenRoughness: 0.35,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, attachments: [] };
}

function buildWaxMarbled() {
  const geo = createRoundedBoxGeometry(1.88, 0.72, 1.42, 0.18, 18); // 3888 triangles

  const material = new THREE.MeshPhysicalMaterial({
    map: createMarbledWaxTexture(),
    color: '#ffffff',
    roughness: 0.15,
    metalness: 0.0,
    clearcoat: 0.82,
    clearcoatRoughness: 0.12,
    ior: 1.48,
    sheen: 0.16,
    sheenColor: new THREE.Color('#fff5e6'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, attachments: [] };
}

/**
 * Crée l'objet 3D complet correspondant à son identifiant dans le catalogue.
 */
export function createStudioObject(objectId) {
  const meta = OBJECT_CATALOG.find((item) => item.id === objectId) || OBJECT_CATALOG[0];

  let built;
  switch (meta.id) {
    case 'squishy-cloud':
      built = buildSquishyCloud();
      break;
    case 'squishy-paw':
      built = buildSquishyPaw();
      break;
    case 'squishy-mochi':
      built = buildSquishyMochi();
      break;
    case 'squishy-strawberry':
      built = buildSquishyStrawberry();
      break;
    case 'butter-block':
      built = buildButterBlock();
      break;
    case 'butter-salted':
      built = buildButterSalted();
      break;
    case 'wax-lavender':
      built = buildWaxPuck('#c8b3f5');
      break;
    case 'wax-sky':
      built = buildWaxPuck('#9ad4f7');
      break;
    case 'wax-marbled':
      built = buildWaxMarbled();
      break;
    default:
      built = buildSquishyCloud();
  }

  const root = new THREE.Group();
  root.name = `StudioObject_${meta.id}`;
  root.add(built.mesh);
  for (const att of built.attachments) {
    root.add(att.object);
  }

  return {
    meta,
    root,
    mesh: built.mesh,
    attachments: built.attachments,
  };
}

/**
 * Outil 3D : Tampon Sceau miniature (manche bois pastel + tête laiton doré).
 */
export function createStampToolMesh() {
  const group = new THREE.Group();
  group.visible = false;

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e9c88a',
    roughness: 0.24,
    metalness: 0.78,
  });

  const woodHandleMat = new THREE.MeshPhysicalMaterial({
    color: '#f4c5d2',
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.66, 0.22, 32), brassMat);
  head.position.y = 0.11;
  head.castShadow = true;
  group.add(head);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.18, 20), brassMat);
  collar.position.y = 0.30;
  collar.castShadow = true;
  group.add(collar);

  const profile = [
    new THREE.Vector2(0.0, 0.38),
    new THREE.Vector2(0.16, 0.38),
    new THREE.Vector2(0.14, 0.62),
    new THREE.Vector2(0.24, 0.92),
    new THREE.Vector2(0.28, 1.18),
    new THREE.Vector2(0.22, 1.38),
    new THREE.Vector2(0.08, 1.48),
    new THREE.Vector2(0.0, 1.50),
  ];
  const handle = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), woodHandleMat);
  handle.castShadow = true;
  group.add(handle);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), brassMat);
  cap.scale.set(1.2, 0.5, 1.2);
  cap.position.y = 1.50;
  group.add(cap);

  return group;
}

/**
 * Outil 3D : Couteau à beurre / Spatule kawaii.
 */
export function createKnifeToolMesh() {
  const group = new THREE.Group();
  group.visible = false;

  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#eef2f6',
    roughness: 0.18,
    metalness: 0.85,
  });

  const handleMat = new THREE.MeshPhysicalMaterial({
    color: '#b6ebd6',
    roughness: 0.32,
    clearcoat: 0.4,
  });

  const ferruleMat = new THREE.MeshStandardMaterial({
    color: '#e9c88a',
    roughness: 0.28,
    metalness: 0.72,
  });

  const rig = new THREE.Group();
  rig.rotation.x = 0.25;
  rig.rotation.z = -0.35;
  group.add(rig);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.85, 0.02);
  bladeShape.quadraticCurveTo(1.02, 0.06, 0.98, 0.20);
  bladeShape.quadraticCurveTo(0.84, 0.30, 0.0, 0.24);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0.18, 0.24, 0);
  blade.rotation.z = -0.42;
  blade.castShadow = true;
  rig.add(blade);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 14), ferruleMat);
  ferrule.position.set(-0.34, 0.48, 0);
  ferrule.rotation.z = Math.PI / 2 - 0.42;
  rig.add(ferrule);

  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.62, 8, 16), handleMat);
  handle.position.set(-0.74, 0.66, 0);
  handle.rotation.z = Math.PI / 2 - 0.42;
  handle.castShadow = true;
  rig.add(handle);

  return group;
}

/**
 * Petit anneau discret au point de contact du doigt.
 */
export function createFingerCursorMesh() {
  const geo = new THREE.RingGeometry(0.14, 0.185, 28);
  const mat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 10;
  return mesh;
}
