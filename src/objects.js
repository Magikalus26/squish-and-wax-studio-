import * as THREE from 'three';

/**
 * Catalogue des objets de Squish & Wax Studio.
 * Objet par défaut : "Patte de Chat Taba" (index 0).
 */
export const OBJECT_CATALOG = [
  // Squishies : Patte Taba (par défaut), Nuage Mousse (4 sphères mates), Fraise Dodue
  {
    id: 'squishy-paw',
    category: 'squishy',
    name: 'Patte de Chat Taba',
    shortName: 'Patte Taba',
    subtitle: 'Patte de Chat • Gel Taba',
    swatch: '#ff8fb8',
    mode: 'taba',
    shavingColor: '#ff9ec4',
    waxDipColor: '#9c5a42', // glaçage chocolat caramel ultra contrastant sur rose bonbon
  },
  {
    id: 'squishy-cloud',
    category: 'squishy',
    name: 'Nuage Mousse',
    shortName: 'Nuage Mousse',
    subtitle: 'Nuage Mousse • Slow-Rise',
    swatch: '#f2f7ff',
    mode: 'slow-rise',
    shavingColor: '#fff8f2',
    waxDipColor: '#ee6b9c', // glaçage fraise vif sur nuage blanc mat
  },
  {
    id: 'squishy-strawberry',
    category: 'squishy',
    name: 'Fraise Dodue',
    shortName: 'Fraise Mousse',
    subtitle: 'Fraise Dodue • Slow-Rise',
    swatch: '#ff8f99',
    mode: 'slow-rise',
    shavingColor: '#ffbfa3',
    waxDipColor: '#8d513b', // chocolat fondant sur fraise
  },

  // Beurre (100% plastique permanent)
  {
    id: 'butter-block',
    category: 'butter',
    name: 'Motte Kawaii',
    shortName: 'Motte Kawaii',
    subtitle: 'Motte de Beurre • Kawaii',
    swatch: '#ffe98a',
    mode: 'plastic',
    materialKind: 'butter',
    shavingColor: '#ffec99',
    waxDipColor: '#e86f99', // glaçage framboise sur beurre jaune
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
    waxDipColor: '#7ebce8', // cire bleu ciel sur beurre salé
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
    waxDipColor: '#f2c46d', // enrobage miel doré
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
    waxDipColor: '#f07ba6', // enrobage fraise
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
    waxDipColor: '#a88ce6', // enrobage lavande
  },
];

/**
 * Construit un cube subdivisé soudé (zéro couture).
 */
function createWeldedUnitCube(segs = 14) {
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
        indices.push(a, b, d, b, c, d);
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

function applyContinuousUVs(geo, uvScale = 0.44) {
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

function finalizeDeformableGeometry(geo, uvScale = 0.44) {
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  geo.translate(0, -minY + 0.004, 0);
  return applyContinuousUVs(geo, uvScale);
}

/**
 * Sphère/ellipsoïde soudé déformable centré en (cx, cy, cz) avec rayons (rx, ry, rz).
 */
function createWeldedEllipsoidGeometry(rx, ry, rz, cx = 0, cy = 0, cz = 0, segs = 10, flatBottomY = null) {
  const geo = createWeldedUnitCube(segs);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    let x = cx + sx * rx;
    let y = cy + sy * ry;
    let z = cz + sz * rz;

    if (flatBottomY !== null && y < flatBottomY) {
      y = flatBottomY + (y - flatBottomY) * 0.14;
    }
    pos.setXYZ(i, x, y, z);
  }

  return applyContinuousUVs(geo, 0.45);
}

/**
 * Pavé rectangulaire aux bords arrondis soudé (Beurre / Cire).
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
 * Crée un vrai visage Kawaii : yeux noirs brillants (MeshStandardMaterial), reflets blancs,
 * petites joues roses et sourire mignon.
 */
function createKawaiiFaceAttachments(config) {
  const attachments = [];
  const {
    eyeSpacing = 0.26,
    eyeY = 0.56,
    eyeZ = 0.72,
    eyeRadius = 0.072,
    cheekOffset = 0.17,
    cheekY = 0.46,
    smileY = 0.47,
    targetMeshIndex = 0,
  } = config;

  // Yeux noirs brillants en MeshStandardMaterial
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#1b1210',
    roughness: 0.08,
    metalness: 0.18,
  });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: '#ff85ab',
    roughness: 0.55,
    metalness: 0.0,
    transparent: true,
    opacity: 0.82,
  });

  const buildEye = (side) => {
    const group = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 14, 12), eyeMat);
    ball.scale.set(1.0, 1.1, 0.72);
    group.add(ball);

    const specBig = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.36, 8, 8), sparkleMat);
    specBig.position.set(side * eyeRadius * 0.24, eyeRadius * 0.3, eyeRadius * 0.58);
    group.add(specBig);

    const specTiny = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.18, 6, 6), sparkleMat);
    specTiny.position.set(-side * eyeRadius * 0.22, -eyeRadius * 0.18, eyeRadius * 0.62);
    group.add(specTiny);

    return group;
  };

  for (const side of [-1, 1]) {
    attachments.push({
      object: buildEye(side),
      anchorPos: new THREE.Vector3(side * eyeSpacing, eyeY, eyeZ),
      surfacePush: 0.015,
      alignToNormal: true,
      meshIndex: targetMeshIndex,
    });

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 1.15, 12, 10), cheekMat);
    cheek.scale.set(1.4, 0.72, 0.35);
    attachments.push({
      object: cheek,
      anchorPos: new THREE.Vector3(side * (eyeSpacing + cheekOffset), cheekY, eyeZ - 0.03),
      surfacePush: 0.01,
      alignToNormal: true,
      meshIndex: targetMeshIndex,
    });
  }

  // Petit sourire doux en arc
  const smileGeo = new THREE.TorusGeometry(eyeRadius * 1.05, eyeRadius * 0.22, 8, 16, Math.PI * 0.78);
  const smile = new THREE.Mesh(smileGeo, eyeMat);
  smile.rotation.z = Math.PI + Math.PI * 0.11;
  attachments.push({
    object: smile,
    anchorPos: new THREE.Vector3(0, smileY, eyeZ + 0.02),
    surfacePush: 0.016,
    alignToNormal: true,
    meshIndex: targetMeshIndex,
  });

  return attachments;
}

/**
 * Texture du papier d'emballage plié "Beurre Doux" pour la Motte Kawaii.
 */
function createButterWrapperTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Papier parchemin crème doux
  ctx.fillStyle = '#fff9ee';
  ctx.fillRect(0, 0, size, size);

  // Bandes pastel dorées façon beurrerie kawaii
  ctx.fillStyle = '#f8df9c';
  for (let x = 0; x < size; x += 32) {
    ctx.fillRect(x, 0, 12, size);
  }

  // Bandeau central clair
  ctx.fillStyle = 'rgba(255, 252, 245, 0.92)';
  ctx.fillRect(0, 88, size, 80);
  ctx.strokeStyle = '#d9a95b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.lineTo(size, 92);
  ctx.moveTo(0, 164);
  ctx.lineTo(size, 164);
  ctx.stroke();

  ctx.fillStyle = '#996b34';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEURRE', size / 2, 124);
  ctx.font = '600 17px sans-serif';
  ctx.fillText('• DOUX •', size / 2, 150);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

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

  ctx.fillStyle = 'rgba(255, 245, 214, 0.84)';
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

// =========================================================================
// CONSTRUCTEURS DE VRAIS OBJETS KAWAII MULTI-MAILLAGES
// =========================================================================

/**
 * 1. Squishy "Patte de Chat Taba" (OBJET PAR DÉFAUT)
 * Gros coussinet central rose bonbon translucide (transmission: 0.6, roughness: 0.15, clearcoat: 1.0)
 * + coussinet cœur central + 4 vrais coussinets d'orteils sur le dessus + visage kawaii !
 */
function buildSquishyPaw() {
  const deformableMeshes = [];

  // Matériau gelée / bonbon rose translucide (base de la patte)
  const jellyBaseMat = new THREE.MeshPhysicalMaterial({
    color: '#ffb2cf',
    roughness: 0.15,
    metalness: 0.0,
    transmission: 0.6,
    thickness: 1.35,
    ior: 1.44,
    attenuationColor: new THREE.Color('#ff5e98'),
    attenuationDistance: 1.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    sheen: 0.25,
    sheenColor: new THREE.Color('#fff0f6'),
  });

  // Matériau rose fraise vif brillant pour le coussinet cœur et les 4 orteils
  const toeBeanMat = new THREE.MeshPhysicalMaterial({
    color: '#ff5d96',
    roughness: 0.12,
    metalness: 0.0,
    transmission: 0.35,
    thickness: 0.85,
    ior: 1.44,
    attenuationColor: new THREE.Color('#e62e73'),
    attenuationDistance: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // Base principale de la patte de chat (coussin dodu et stable, 1536 tris)
  const baseGeo = createWeldedEllipsoidGeometry(1.18, 0.42, 1.06, 0, 0.34, 0.04, 12, 0.02);
  const basePos = baseGeo.attributes.position;
  for (let i = 0; i < basePos.count; i++) {
    const x = basePos.getX(i);
    const y = basePos.getY(i);
    const z = basePos.getZ(i);
    // Légère silhouette de patte plus large vers l'avant (les orteils)
    const frontWiden = z < 0 ? 1.0 + Math.min(0.12, (-z) * 0.14) : 1.0 - z * 0.05;
    basePos.setXYZ(i, x * frontWiden, Math.max(0.008, y), z);
  }
  baseGeo.computeVertexNormals();

  const baseMesh = new THREE.Mesh(baseGeo, jellyBaseMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  deformableMeshes.push(baseMesh);

  // Gros coussinet central en forme de cœur doux posé sur le dessus
  const palmGeo = createWeldedEllipsoidGeometry(0.54, 0.24, 0.42, 0, 0.68, 0.24, 8);
  const palmPos = palmGeo.attributes.position;
  for (let i = 0; i < palmPos.count; i++) {
    const x = palmPos.getX(i);
    const y = palmPos.getY(i);
    const z = palmPos.getZ(i);
    // Petite encoche cœur sur le côté arrière/avant du coussinet
    const heartIndent = Math.exp(-Math.pow(x / 0.16, 2)) * (z > 0.22 ? 0.09 : 0);
    palmPos.setXYZ(i, x, y, z - heartIndent);
  }
  palmGeo.computeVertexNormals();
  const palmMesh = new THREE.Mesh(palmGeo, toeBeanMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  deformableMeshes.push(palmMesh);

  // 4 vrais petits coussinets d'orteils bien rebondis en arc sur le dessus
  const toeSpecs = [
    { x: -0.68, y: 0.64, z: -0.26, rx: 0.23, ry: 0.20, rz: 0.27, rotY: 0.34 },
    { x: -0.24, y: 0.68, z: -0.54, rx: 0.23, ry: 0.21, rz: 0.28, rotY: 0.11 },
    { x: 0.24, y: 0.68, z: -0.54, rx: 0.23, ry: 0.21, rz: 0.28, rotY: -0.11 },
    { x: 0.68, y: 0.64, z: -0.26, rx: 0.23, ry: 0.20, rz: 0.27, rotY: -0.34 },
  ];

  for (const t of toeSpecs) {
    const toeGeo = createWeldedEllipsoidGeometry(t.rx, t.ry, t.rz, 0, 0, 0, 7);
    toeGeo.rotateY(t.rotY);
    toeGeo.translate(t.x, t.y, t.z);
    toeGeo.computeVertexNormals();

    const toeMesh = new THREE.Mesh(toeGeo, toeBeanMat);
    toeMesh.castShadow = true;
    toeMesh.receiveShadow = true;
    deformableMeshes.push(toeMesh);
  }

  // Petit visage Kawaii sur la face avant de la patte (yeux noirs brillants + joues roses)
  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.23,
    eyeY: 0.34,
    eyeZ: 1.04,
    eyeRadius: 0.058,
    cheekOffset: 0.15,
    cheekY: 0.27,
    smileY: 0.28,
    targetMeshIndex: 0,
  });

  return { mesh: baseMesh, deformableMeshes, attachments, decorativeObjects: [] };
}

/**
 * 2. Squishy "Nuage Mousse" (Assemblage de 4 sphères douces blanc/pastel mat, roughness: 0.85)
 */
function buildSquishyCloud() {
  const deformableMeshes = [];

  // Aspect mousse mate très douce (roughness: 0.85, zéro brillance plastique)
  const foamMat = new THREE.MeshPhysicalMaterial({
    color: '#fdf9f6',
    roughness: 0.85,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.55,
    sheenColor: new THREE.Color('#eef5ff'),
    sheenRoughness: 0.9,
  });

  // 4 vraies sphères douces assemblées en nuage kawaii bien lisible
  const puffs = [
    // Sphère centrale principale (porte le visage)
    { rx: 0.68, ry: 0.62, rz: 0.64, cx: 0.0, cy: 0.52, cz: 0.06, segs: 11 },
    // Sphère gauche dodue
    { rx: 0.54, ry: 0.48, rz: 0.52, cx: -0.62, cy: 0.40, cz: 0.04, segs: 9 },
    // Sphère droite dodue
    { rx: 0.54, ry: 0.48, rz: 0.52, cx: 0.62, cy: 0.40, cz: 0.02, segs: 9 },
    // Sphère supérieure arrière pour un volume nuageux rond et craquant
    { rx: 0.52, ry: 0.48, rz: 0.48, cx: -0.14, cy: 0.72, cz: -0.24, segs: 9 },
  ];

  for (const p of puffs) {
    const geo = createWeldedEllipsoidGeometry(p.rx, p.ry, p.rz, p.cx, p.cy, p.cz, p.segs, 0.012);
    const mesh = new THREE.Mesh(geo, foamMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    deformableMeshes.push(mesh);
  }

  // Visage kawaii bien visible sur la sphère centrale
  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.24,
    eyeY: 0.56,
    eyeZ: 0.69,
    eyeRadius: 0.068,
    cheekOffset: 0.16,
    cheekY: 0.46,
    smileY: 0.47,
    targetMeshIndex: 0,
  });

  return { mesh: deformableMeshes[0], deformableMeshes, attachments, decorativeObjects: [] };
}

/**
 * 3. Beurre "Motte Kawaii" : vrai pavé rectangulaire aux bords arrondis,
 * visage souriant devant + papier d'emballage plié sur le côté !
 */
function buildButterBlock() {
  const geo = createRoundedBoxGeometry(2.12, 0.88, 1.32, 0.13, 16); // 3072 triangles

  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffe98a',
    roughness: 0.25,
    metalness: 0.0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.32,
    sheen: 0.18,
    sheenColor: new THREE.Color('#fffbe8'),
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Petit visage souriant devant (légèrement décalé vers la droite, hors du papier plié)
  const attachments = createKawaiiFaceAttachments({
    eyeSpacing: 0.24,
    eyeY: 0.48,
    eyeZ: 0.66,
    eyeRadius: 0.056,
    cheekOffset: 0.15,
    cheekY: 0.39,
    smileY: 0.40,
    targetMeshIndex: 0,
  });
  // Décale le visage kawaii sur la partie droite beurrée bien visible
  for (const att of attachments) {
    att.anchorPos.x += 0.32;
  }

  // Papier d'emballage plié sur le côté gauche de la motte
  const wrapperGroup = new THREE.Group();
  wrapperGroup.name = 'ButterWrapper';

  const paperTex = createButterWrapperTexture();
  const paperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Manchon plié entourant le tiers gauche du pavé de beurre
  const cuffW = 0.72;
  const cuffH = 0.91;
  const cuffD = 1.36;
  const cuffX = -0.73;

  // Dessus du papier
  const topPaper = new THREE.Mesh(new THREE.BoxGeometry(cuffW, 0.02, cuffD), paperMat);
  topPaper.position.set(cuffX, cuffH, 0);
  topPaper.castShadow = true;
  wrapperGroup.add(topPaper);

  // Face avant du papier
  const frontPaper = new THREE.Mesh(new THREE.BoxGeometry(cuffW, cuffH, 0.02), paperMat);
  frontPaper.position.set(cuffX, cuffH * 0.5, cuffD * 0.5);
  frontPaper.castShadow = true;
  wrapperGroup.add(frontPaper);

  // Face arrière du papier
  const backPaper = new THREE.Mesh(new THREE.BoxGeometry(cuffW, cuffH, 0.02), paperMat);
  backPaper.position.set(cuffX, cuffH * 0.5, -cuffD * 0.5);
  backPaper.castShadow = true;
  wrapperGroup.add(backPaper);

  // Face gauche fermée + jolis rabats triangulaires pliés
  const leftPaper = new THREE.Mesh(new THREE.BoxGeometry(0.02, cuffH, cuffD), paperMat);
  leftPaper.position.set(cuffX - cuffW * 0.5, cuffH * 0.5, 0);
  leftPaper.castShadow = true;
  wrapperGroup.add(leftPaper);

  // Rabat plié qui dépasse joliment sur le dessus-droit
  const flapGeo = new THREE.PlaneGeometry(0.28, cuffD * 0.96);
  const flap = new THREE.Mesh(flapGeo, paperMat);
  flap.position.set(cuffX + cuffW * 0.5 + 0.11, cuffH + 0.045, 0);
  flap.rotation.x = -Math.PI / 2;
  flap.rotation.y = 0.28;
  flap.castShadow = true;
  wrapperGroup.add(flap);

  // Petit rabat plié en triangle sur le flanc gauche
  const triShape = new THREE.Shape();
  triShape.moveTo(0, -0.58);
  triShape.lineTo(0, 0.58);
  triShape.lineTo(0.42, 0);
  triShape.closePath();
  const triMesh = new THREE.Mesh(new THREE.ShapeGeometry(triShape), paperMat);
  triMesh.position.set(cuffX - cuffW * 0.5 - 0.015, cuffH * 0.5, 0);
  triMesh.rotation.y = -Math.PI / 2;
  triMesh.rotation.z = -Math.PI / 2;
  wrapperGroup.add(triMesh);

  return {
    mesh,
    deformableMeshes: [mesh],
    attachments,
    decorativeObjects: [wrapperGroup],
  };
}

function buildSquishyStrawberry() {
  const geo = createWeldedUnitCube(16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    const t = sy * 0.5 + 0.5;
    const profile = 0.72 + Math.sin(t * Math.PI * 0.88 + 0.22) * 0.44 - Math.pow(t, 2.6) * 0.28;

    let x = sx * profile * 1.05;
    let z = sz * profile * 1.05;
    let y = sy * 0.94;
    if (y < -0.62) y = -0.62 + (y + 0.62) * 0.24;

    pos.setXYZ(i, x, y, z);
  }

  finalizeDeformableGeometry(geo, 0.44);

  const material = new THREE.MeshPhysicalMaterial({
    map: createStrawberryTexture(),
    color: '#ffffff',
    roughness: 0.72,
    metalness: 0.0,
    clearcoat: 0.06,
    sheen: 0.45,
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
    targetMeshIndex: 0,
  });

  const crownGroup = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: '#78d6a6', roughness: 0.65 });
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
  attachments.push({
    object: crownGroup,
    anchorPos: new THREE.Vector3(0, geo.boundingBox.max.y, 0),
    surfacePush: 0.01,
    alignToNormal: true,
    upAlign: true,
    meshIndex: 0,
  });

  return { mesh, deformableMeshes: [mesh], attachments, decorativeObjects: [] };
}

function buildButterSalted() {
  const geo = createWeldedUnitCube(16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    let x = sx * 1.18;
    let z = sz * 0.92;
    let y = sy * 0.62;
    if (y < -0.34) y = -0.34 + (y + 0.34) * 0.16;
    else if (y > 0.24) y = 0.24 + (y - 0.24) * 0.72;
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
  return { mesh, deformableMeshes: [mesh], attachments: [], decorativeObjects: [] };
}

function buildWaxPuck(hexColor) {
  const geo = createWeldedUnitCube(18);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [sx, sy, sz] = cubeToSphere(pos.getX(i), pos.getY(i), pos.getZ(i));
    const rHoriz = Math.hypot(sx, sz);
    const edgeSoft = 1.0 + Math.sin(Math.atan2(sz, sx) * 3.0) * 0.015;
    let x = sx * 1.06 * edgeSoft;
    let z = sz * 1.06 * edgeSoft;
    let y = sy * 0.42;

    if (y < -0.22) y = -0.22 + (y + 0.22) * 0.14;
    else if (y > 0.18) y = 0.18 + (y - 0.18) * (0.76 - rHoriz * 0.08);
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
  return { mesh, deformableMeshes: [mesh], attachments: [], decorativeObjects: [] };
}

function buildWaxMarbled() {
  const geo = createRoundedBoxGeometry(1.88, 0.72, 1.42, 0.18, 18);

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
  return { mesh, deformableMeshes: [mesh], attachments: [], decorativeObjects: [] };
}

/**
 * Crée l'objet 3D complet (avec tous ses sous-maillages kawaii et accessoires).
 */
export function createStudioObject(objectId) {
  const meta = OBJECT_CATALOG.find((item) => item.id === objectId) || OBJECT_CATALOG[0];

  let built;
  switch (meta.id) {
    case 'squishy-paw':
      built = buildSquishyPaw();
      break;
    case 'squishy-cloud':
      built = buildSquishyCloud();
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
      built = buildSquishyPaw();
  }

  const root = new THREE.Group();
  root.name = `StudioObject_${meta.id}`;
  for (const m of built.deformableMeshes) {
    root.add(m);
  }
  for (const att of built.attachments) {
    root.add(att.object);
  }
  for (const deco of built.decorativeObjects) {
    root.add(deco);
  }

  return {
    meta,
    root,
    mesh: built.mesh,
    deformableMeshes: built.deformableMeshes,
    attachments: built.attachments,
  };
}

/**
 * Outil 3D : Tampon Sceau miniature.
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
