import * as THREE from 'three';

/**
 * Génère une texture bruitée blanche/pastel mate pour l'aspect "Givré / Cristallin" de la cire froide.
 */
function createFrostNoiseTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base pastel givrée lumineuse
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(0, 0, size, size);

  // Grain givré cristallin (bruit haute fréquence)
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 46;
    const sparkle = Math.random() > 0.965 ? 36 : 0;
    d[i] = Math.min(255, Math.max(185, 232 + n + sparkle));
    d[i + 1] = Math.min(255, Math.max(192, 238 + n + sparkle));
    d[i + 2] = Math.min(255, Math.max(204, 248 + n + sparkle));
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Fines craquelures / veines de givre blanches
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 26; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 48;
      y += (Math.random() - 0.5) * 48;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  return tex;
}

/**
 * Crée un pool de 5 formes variées d'écailles de cire 3D plates et anguleuses (bien visibles sur mobile).
 */
function createAngularShardGeometries() {
  const geometries = [];

  for (let variant = 0; variant < 5; variant++) {
    const sides = 4 + (variant % 3); // 4, 5 ou 6 côtés irréguliers
    const shape = new THREE.Shape();
    const baseRadius = 0.11 + variant * 0.018;

    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2 + (variant * 0.7) + (i % 2) * 0.22;
      const r = baseRadius * (0.72 + ((i * 37 + variant * 19) % 10) * 0.055);
      const px = Math.cos(angle) * r * (1.15 + (variant % 2) * 0.2);
      const py = Math.sin(angle) * r * 0.85;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    geo.center();
    geometries.push(geo);
  }

  return geometries;
}

/**
 * Construit un maillage sphérique soudé (segs = 14 => 2352 triangles) pour envelopper l'objet.
 */
function createWeldedSphereShell(segs = 14) {
  const vertexMap = new Map();
  const positions = [];
  const indices = [];

  const getVertex = (ix, iy, iz) => {
    const key = `${ix},${iy},${iz}`;
    let idx = vertexMap.get(key);
    if (idx === undefined) {
      idx = positions.length / 3;
      vertexMap.set(key, idx);
      const x = (ix / segs) * 2 - 1;
      const y = (iy / segs) * 2 - 1;
      const z = (iz / segs) * 2 - 1;
      const x2 = x * x, y2 = y * y, z2 = z * z;
      positions.push(
        x * Math.sqrt(Math.max(0, 1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3)),
        y * Math.sqrt(Math.max(0, 1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3)),
        z * Math.sqrt(Math.max(0, 1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3))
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

/**
 * Géométrie de copeau enroulé pour l'outil Couteau (beurre / cire).
 */
function createCurledShavingGeometry() {
  const segsU = 7;
  const segsV = 2;
  const positions = [];
  const indices = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV - 0.5;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const angle = u * Math.PI * 1.55;
      const radius = 0.058 + (1 - u) * 0.03;
      const x = Math.cos(angle) * radius - radius * 0.4;
      const y = Math.sin(angle) * radius;
      const z = v * (0.12 - u * 0.035);
      positions.push(x, y, z);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = a + (segsU + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Système de copeaux / lamelles tombant sur la planche avec physique simple (Couteau).
 */
export class ShavingSystem {
  constructor(parentGroup, maxCount = 34) {
    this.group = new THREE.Group();
    this.group.name = 'ShavingsGroup';
    parentGroup.add(this.group);

    this.maxCount = maxCount;
    this.sharedGeo = createCurledShavingGeometry();
    this.sharedMat = new THREE.MeshPhysicalMaterial({
      color: '#fff1b8',
      roughness: 0.24,
      clearcoat: 0.35,
      side: THREE.DoubleSide,
    });

    this.items = [];
    this.nextIndex = 0;
  }

  setStyle(hexColor, isWax = false) {
    this.sharedMat.color.set(hexColor);
    this.sharedMat.roughness = isWax ? 0.16 : 0.25;
    this.sharedMat.clearcoat = isWax ? 0.78 : 0.32;
  }

  spawn(worldPos, dirVec) {
    let entry;
    if (this.items.length < this.maxCount) {
      const mesh = new THREE.Mesh(this.sharedGeo, this.sharedMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      entry = {
        mesh,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        settled: false,
        life: 0,
      };
      this.items.push(entry);
    } else {
      entry = this.items[this.nextIndex];
      this.nextIndex = (this.nextIndex + 1) % this.maxCount;
    }

    const sideSign = Math.random() < 0.5 ? -1 : 1;
    const perpX = -dirVec.z * sideSign;
    const perpZ = dirVec.x * sideSign;

    entry.mesh.visible = true;
    entry.mesh.position.copy(worldPos);
    entry.mesh.position.y += 0.06;
    entry.mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    const s = 0.8 + Math.random() * 0.5;
    entry.mesh.scale.set(s, s, s * (0.85 + Math.random() * 0.4));

    entry.vel.set(
      perpX * (0.65 + Math.random() * 0.7) + dirVec.x * 0.25,
      0.85 + Math.random() * 0.65,
      perpZ * (0.65 + Math.random() * 0.7) + dirVec.z * 0.25
    );
    entry.angVel.set(
      (Math.random() - 0.5) * 9,
      (Math.random() - 0.5) * 9,
      (Math.random() - 0.5) * 9
    );
    entry.settled = false;
    entry.life = 0;
  }

  update(dt) {
    const step = Math.min(dt, 0.04);
    const floorY = 0.032;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (!item.mesh.visible || item.settled) continue;

      item.life += step;
      item.vel.y -= 9.8 * step;
      item.mesh.position.addScaledVector(item.vel, step);
      item.mesh.rotation.x += item.angVel.x * step;
      item.mesh.rotation.y += item.angVel.y * step;
      item.mesh.rotation.z += item.angVel.z * step;

      if (item.mesh.position.y <= floorY) {
        item.mesh.position.y = floorY;
        if (Math.abs(item.vel.y) > 0.28) {
          item.vel.y = -item.vel.y * 0.22;
        } else {
          item.vel.y = 0;
        }
        item.vel.x *= 0.76;
        item.vel.z *= 0.76;
        item.angVel.multiplyScalar(0.72);

        if (item.vel.lengthSq() < 0.0025 && item.angVel.lengthSq() < 0.04) {
          item.settled = true;
        }
      }

      if (item.life > 5.0 || item.mesh.position.y < -1.5) {
        item.settled = true;
      }
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].mesh.visible = false;
      this.items[i].settled = true;
    }
  }
}

/**
 * Système complet de Coque de Cire dégoulinante + Givrage mat cristallin +
 * Explosion spectaculaire de 10 à 15 écailles 3D plates et anguleuses au CRAC !
 */
export class WaxShellSystem {
  constructor(parentScene, coreRoot, coreMeshes, waxHexColor = '#c45e7e') {
    this.scene = parentScene;
    this.coreRoot = coreRoot;
    this.coreMeshes = coreMeshes;
    this.maxLayers = 5;
    this.layers = 0;
    this.frosted = false;
    this.frostMix = 0;
    this.crackCooldown = 0;

    this.baseColor = new THREE.Color(waxHexColor);
    this.frostColor = this.baseColor.clone().lerp(new THREE.Color('#f4f8ff'), 0.42);
    this.frostTexture = createFrostNoiseTexture();

    // Groupe monde pour les débris/écailles 3D qui tombent sur la table en bois
    this.shardsGroup = new THREE.Group();
    this.shardsGroup.name = 'WaxDebrisGroup';
    this.scene.add(this.shardsGroup);

    this.shardGeometries = createAngularShardGeometries();
    this.shardMat = new THREE.MeshStandardMaterial({
      color: this.frostColor.clone(),
      map: this.frostTexture,
      roughness: 0.84,
      metalness: 0.02,
    });

    this.shards = [];
    this.maxShards = 72;

    // Géométrie de la coque enveloppante (+3% à +9% plus grande, avec gouttes dégoulinantes)
    this.shellGeo = null;
    this.restShellPositions = null;
    this.restShellNormals = null;
    this.cells = [];
    this.intactCellCount = 0;
    this.shellCenter = new THREE.Vector3();

    // Matériau 100% opaque/net (aucun conflit avec la transmission du Taba Squishy dessous !)
    this.shellMat = new THREE.MeshPhysicalMaterial({
      color: this.baseColor.clone(),
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      ior: 1.48,
      sheen: 0.15,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    });

    this.shellMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.shellMat);
    this.shellMesh.castShadow = true;
    this.shellMesh.receiveShadow = true;
    this.shellMesh.visible = false;
    this.shellMesh.name = 'DrippingWaxShell';
    this.coreRoot.add(this.shellMesh);

    this._tmpWorld = new THREE.Vector3();
    this._tmpLocal = new THREE.Vector3();
    this._dipAnim = 0;
  }

  /**
   * Enveloppe l'objet réel (multi-maillages) par shrink-wrap + effets de cire dégoulinante sur la jupe basse.
   */
  _buildWrappedDripShell() {
    this.coreRoot.updateMatrixWorld(true);

    // Boîte englobante globale de l'objet (tous ses maillages kawaii)
    const box = new THREE.Box3();
    for (const m of this.coreMeshes) {
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
      const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrix);
      box.union(b);
    }
    box.getCenter(this.shellCenter);
    const size = new THREE.Vector3();
    box.getSize(size);
    const half = size.clone().multiplyScalar(0.5);

    const geo = createWeldedSphereShell(14);
    const pos = geo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);

    const rc = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const invRoot = this.coreRoot.matrixWorld.clone().invert();
    const hitLocal = new THREE.Vector3();

    // Sauvegarde temporaire de l'échelle/pos si animation en cours
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i);
      const dy = pos.getY(i);
      const dz = pos.getZ(i);

      // Rayon entrant vers le centre de l'objet pour épouser sa vraie silhouette 3D (coussinets, sphères, pavé)
      rayOrigin.set(
        this.shellCenter.x + dx * 3.2,
        this.shellCenter.y + dy * 3.2,
        this.shellCenter.z + dz * 3.2
      ).applyMatrix4(this.coreRoot.matrixWorld);

      const worldCenter = this.shellCenter.clone().applyMatrix4(this.coreRoot.matrixWorld);
      rayDir.subVectors(worldCenter, rayOrigin).normalize();

      rc.set(rayOrigin, rayDir);
      const hits = rc.intersectObjects(this.coreMeshes, false);

      let px, py, pz;
      if (hits.length > 0) {
        hitLocal.copy(hits[0].point).applyMatrix4(invRoot);
        px = hitLocal.x;
        py = hitLocal.y;
        pz = hitLocal.z;
      } else {
        px = this.shellCenter.x + dx * half.x * 0.96;
        py = this.shellCenter.y + dy * half.y * 0.96;
        pz = this.shellCenter.z + dz * half.z * 0.96;
      }

      // Effet visuel de cire qui dégouline sur le pourtour bas (gouttes douces ondulantes)
      const angle = Math.atan2(pz - this.shellCenter.z, px - this.shellCenter.x);
      const dripWave =
        Math.sin(angle * 6.0 + 0.4) * 0.5 +
        Math.sin(angle * 11.0 - 1.1) * 0.35 +
        Math.cos(angle * 3.0) * 0.15;
      const lowerMask = Math.max(0, 1.0 - (py / Math.max(0.25, size.y)) * 1.45);
      const dripBulge = Math.max(0, dripWave) * lowerMask * 0.065;

      const ox = px - this.shellCenter.x;
      const oy = py - this.shellCenter.y;
      const oz = pz - this.shellCenter.z;
      const rLen = Math.hypot(ox, oy, oz) || 1;

      // Léger enrobage de base (+3.5% autour de la silhouette réelle)
      const baseScale = 1.035;
      let fx = this.shellCenter.x + ox * baseScale + (ox / rLen) * dripBulge;
      let fy = this.shellCenter.y + oy * baseScale - dripBulge * 0.65;
      let fz = this.shellCenter.z + oz * baseScale + (oz / rLen) * dripBulge;

      fy = Math.max(0.012, fy);
      pos.setXYZ(i, fx, fy, fz);

      uvs[i * 2] = (fx + fy * 0.5) * 0.55 + 0.5;
      uvs[i * 2 + 1] = (fz + fy * 0.45) * 0.55 + 0.5;
    }

    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    this.restShellPositions = new Float32Array(pos.array);
    this.restShellNormals = new Float32Array(geo.attributes.normal.array);

    if (this.shellGeo) this.shellGeo.dispose();
    this.shellGeo = geo;
    this.shellMesh.geometry = geo;

    this._buildVoronoiCells(34);
  }

  _buildVoronoiCells(cellCount) {
    const rest = this.restShellPositions;
    const vCount = rest.length / 3;
    const indices = this.shellGeo.getIndex().array;

    const seeds = [];
    const minDistSq = new Float32Array(vCount).fill(Infinity);
    let chosen = 0;

    for (let s = 0; s < cellCount; s++) {
      const sx = rest[chosen * 3];
      const sy = rest[chosen * 3 + 1];
      const sz = rest[chosen * 3 + 2];
      seeds.push({ x: sx, y: sy, z: sz });

      let farthestIdx = 0;
      let farthestDist = -1;
      for (let i = 0; i < vCount; i++) {
        const dx = rest[i * 3] - sx;
        const dy = rest[i * 3 + 1] - sy;
        const dz = rest[i * 3 + 2] - sz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < minDistSq[i]) minDistSq[i] = d2;
        if (minDistSq[i] > farthestDist) {
          farthestDist = minDistSq[i];
          farthestIdx = i;
        }
      }
      chosen = farthestIdx;
    }

    this.cells = seeds.map(() => ({
      triangles: [],
      broken: false,
      centroid: new THREE.Vector3(),
    }));

    for (let t = 0; t < indices.length; t += 3) {
      const a = indices[t];
      const b = indices[t + 1];
      const c = indices[t + 2];

      const mx = (rest[a * 3] + rest[b * 3] + rest[c * 3]) / 3;
      const my = (rest[a * 3 + 1] + rest[b * 3 + 1] + rest[c * 3 + 1]) / 3;
      const mz = (rest[a * 3 + 2] + rest[b * 3 + 2] + rest[c * 3 + 2]) / 3;

      let bestCell = 0;
      let bestD2 = Infinity;
      for (let s = 0; s < seeds.length; s++) {
        const dx = mx - seeds[s].x;
        const dy = my - seeds[s].y;
        const dz = mz - seeds[s].z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestCell = s;
        }
      }
      this.cells[bestCell].triangles.push(a, b, c);
    }

    for (const cell of this.cells) {
      if (cell.triangles.length === 0) {
        cell.broken = true;
        continue;
      }
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < cell.triangles.length; k++) {
        const vi = cell.triangles[k] * 3;
        cx += rest[vi];
        cy += rest[vi + 1];
        cz += rest[vi + 2];
      }
      const n = cell.triangles.length;
      cell.centroid.set(cx / n, cy / n, cz / n);
    }
  }

  hasIntactShell() {
    return this.layers > 0 && this.intactCellCount > 0;
  }

  /**
   * Ajoute une couche de cire (1 à 5). Dès le 1er clic, enveloppe l'objet d'une vraie coque 3D colorée dégoulinante.
   */
  dipLayer() {
    if (!this.shellGeo) {
      this._buildWrappedDripShell();
    }

    if (this.layers >= this.maxLayers && this.intactCellCount === this.cells.length && !this.frosted) {
      return { layers: this.layers, changed: false };
    }

    this.layers = Math.min(this.maxLayers, this.layers + 1);
    this.frosted = false;
    this.frostMix = 0;
    this.crackCooldown = 0;
    this._dipAnim = 1.0;

    // Répare / ré-enrobe toutes les plaques de cire
    for (const cell of this.cells) {
      cell.broken = cell.triangles.length === 0;
    }

    this._applyLayerThickness();
    this._rebuildIndexBuffer();
    this._applyMaterialState();
    this.shellMesh.visible = true;

    return { layers: this.layers, changed: true };
  }

  _applyLayerThickness() {
    if (!this.shellGeo || !this.restShellPositions) return;
    const pos = this.shellGeo.attributes.position.array;
    const rest = this.restShellPositions;
    const norm = this.restShellNormals;
    // +0.00 sur couche 1 (déjà +3.5%), jusqu'à +0.055 sur couche 5
    const extra = (this.layers - 1) * 0.013;

    for (let i = 0; i < rest.length; i += 3) {
      const bottomMask = rest[i + 1] < 0.04 ? 0.15 : 1.0;
      pos[i] = rest[i] + norm[i] * extra;
      pos[i + 1] = Math.max(0.01, rest[i + 1] + norm[i + 1] * extra * bottomMask);
      pos[i + 2] = rest[i + 2] + norm[i + 2] * extra;
    }

    this.shellGeo.attributes.position.needsUpdate = true;
    this.shellGeo.computeVertexNormals();
    this.shellGeo.computeBoundingSphere();
    this.shellGeo.computeBoundingBox();
  }

  /**
   * Passe la coque en aspect givré/cristallin mat et active le mode Cassant.
   */
  toggleFrost() {
    if (!this.hasIntactShell()) return false;
    this.frosted = !this.frosted;
    this.crackCooldown = 0;
    this._applyMaterialState();
    return this.frosted;
  }

  _applyMaterialState() {
    if (this.layers <= 0) return;

    const f = this.frostMix;
    const nextMap = f > 0.15 ? this.frostTexture : null;
    if (this.shellMat.map !== nextMap) {
      this.shellMat.map = nextMap;
      this.shellMat.needsUpdate = true;
    }

    // Couleur : riche et gourmande tiède -> poudrée / cristalline givrée
    const warmColor = this.baseColor.clone();
    warmColor.offsetHSL(0, (this.layers - 1) * 0.025, -(this.layers - 1) * 0.018);
    const coldColor = warmColor.clone().lerp(new THREE.Color('#ffffff'), 0.36);

    this.shellMat.color.copy(warmColor).lerp(coldColor, f);
    this.shellMat.roughness = THREE.MathUtils.lerp(0.14, 0.86, f);
    this.shellMat.clearcoat = THREE.MathUtils.lerp(0.95, 0.04, f);
    this.shellMat.clearcoatRoughness = THREE.MathUtils.lerp(0.08, 0.85, f);
    this.shellMat.sheen = THREE.MathUtils.lerp(0.16, 0.9, f);

    this.shardMat.color.copy(coldColor);
  }

  _rebuildIndexBuffer() {
    if (!this.shellGeo) return;
    const activeIndices = [];
    let intact = 0;

    for (let c = 0; c < this.cells.length; c++) {
      const cell = this.cells[c];
      if (!cell.broken && cell.triangles.length > 0) {
        intact++;
        const tris = cell.triangles;
        for (let k = 0; k < tris.length; k++) {
          activeIndices.push(tris[k]);
        }
      }
    }

    this.intactCellCount = intact;
    this.shellGeo.setIndex(activeIndices);
    this.shellGeo.computeBoundingSphere();
    this.shellMesh.visible = this.layers > 0 && intact > 0;
  }

  /**
   * Synchronise doucement la coque TIÈDE avec un écrasement local (sans casser).
   */
  applyWarmSquish(localPoint, localNormal, radius = 0.55, depth = 0.16) {
    if (!this.hasIntactShell() || this.frosted || !this.shellGeo) return;

    const pos = this.shellGeo.attributes.position.array;
    const rest = this.restShellPositions;
    const norm = this.restShellNormals;
    const extra = (this.layers - 1) * 0.013;
    const sigma = radius * 0.6;
    const twoSigmaSq = 2 * sigma * sigma;

    for (let i = 0; i < rest.length; i += 3) {
      const bx = rest[i] + norm[i] * extra;
      const by = Math.max(0.01, rest[i + 1] + norm[i + 1] * extra);
      const bz = rest[i + 2] + norm[i + 2] * extra;

      const dx = bx - localPoint.x;
      const dy = by - localPoint.y;
      const dz = bz - localPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const w = Math.exp(-d2 / twoSigmaSq);
      if (w < 0.01) continue;

      const tx = bx - localNormal.x * w * depth;
      const ty = Math.max(0.015, by - localNormal.y * w * depth);
      const tz = bz - localNormal.z * w * depth;

      pos[i] += (tx - pos[i]) * 0.35;
      pos[i + 1] += (ty - pos[i + 1]) * 0.35;
      pos[i + 2] += (tz - pos[i + 2]) * 0.35;
    }

    this.shellGeo.attributes.position.needsUpdate = true;
    this.shellGeo.computeVertexNormals();
  }

  /**
   * LE CRAC ! Troue immédiatement la coque givrée au point d'impact pour révéler le squishy dessous
   * ET fait exploser instantanément 10 à 15 vrais débris 3D plats et anguleux sur la table en bois !
   */
  crackAtWorldPoint(worldPoint, worldNormal, radius = 0.62) {
    if (!this.hasIntactShell() || !this.frosted) {
      return { cracked: false, shardCount: 0 };
    }
    if (this.crackCooldown > 0) {
      return { cracked: false, shardCount: 0 };
    }

    this._tmpLocal.copy(worldPoint);
    this.coreRoot.worldToLocal(this._tmpLocal);

    // Trouver toutes les plaques intactes autour du doigt
    const candidates = [];
    for (let c = 0; c < this.cells.length; c++) {
      const cell = this.cells[c];
      if (cell.broken) continue;
      const d = cell.centroid.distanceTo(this._tmpLocal);
      if (d <= radius) {
        candidates.push({ cell, d });
      }
    }

    // S'il n'y a plus de cire intacte ici, on laisse passer directement vers le cœur mou
    if (candidates.length === 0) {
      return { cracked: false, shardCount: 0 };
    }

    candidates.sort((a, b) => a.d - b.d);
    // Ouvre un vrai trou bien net (4 à 7 plaques) pour révéler immédiatement le squishy coloré dessous !
    const openCount = Math.min(candidates.length, Math.max(4, Math.min(7, candidates.length)));
    for (let k = 0; k < openCount; k++) {
      candidates[k].cell.broken = true;
    }

    // Si moins de 5 petites plaques isolées restent, on libère le tout proprement
    let remaining = 0;
    for (const c of this.cells) if (!c.broken) remaining++;
    if (remaining <= 5) {
      for (const c of this.cells) c.broken = true;
    }

    this._rebuildIndexBuffer();

    // Explosion instantanée de 10 à 15 vrais débris 3D plats et anguleux !
    const burstCount = 10 + Math.floor(Math.random() * 6); // 10 à 15 écailles garanties !
    this._spawnAngularShardBurst(worldPoint, worldNormal, burstCount);

    // Léger cooldown pour éviter un spam 60x/sec pendant un glissement, tout en craquant en chaîne
    this.crackCooldown = 0.16;

    return { cracked: true, shardCount: burstCount };
  }

  _spawnAngularShardBurst(worldPoint, worldNormal, count) {
    const thicknessScale = 0.85 + this.layers * 0.16;

    for (let i = 0; i < count; i++) {
      // Recyclage propre si le plateau est déjà rempli de débris
      let shard;
      if (this.shards.length < this.maxShards) {
        const geo = this.shardGeometries[i % this.shardGeometries.length];
        const mesh = new THREE.Mesh(geo, this.shardMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.shardsGroup.add(mesh);
        shard = {
          mesh,
          vel: new THREE.Vector3(),
          angVel: new THREE.Vector3(),
          settled: false,
          life: 0,
        };
        this.shards.push(shard);
      } else {
        shard = this.shards.shift();
        this.shards.push(shard);
      }

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spread = 0.06 + Math.random() * 0.24;

      shard.mesh.visible = true;
      shard.mesh.position.set(
        worldPoint.x + Math.cos(angle) * spread,
        Math.max(0.14, worldPoint.y + 0.05 + Math.random() * 0.12),
        worldPoint.z + Math.sin(angle) * spread
      );

      shard.mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );

      const s = (0.78 + Math.random() * 0.68) * thicknessScale;
      shard.mesh.scale.set(s, s, 0.7 + this.layers * 0.14);

      // Jaillissement spectaculaire vers l'extérieur et le haut avant la chute
      const horizSpeed = 1.05 + Math.random() * 1.45;
      shard.vel.set(
        Math.cos(angle) * horizSpeed + worldNormal.x * 0.45,
        1.55 + Math.random() * 1.45,
        Math.sin(angle) * horizSpeed + worldNormal.z * 0.45
      );

      shard.angVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      shard.settled = false;
      shard.life = 0;
    }
  }

  update(dt, coreIsRecovering = false) {
    const step = Math.min(dt, 0.04);

    if (this.crackCooldown > 0) {
      this.crackCooldown = Math.max(0, this.crackCooldown - step);
    }

    // Animation visuelle rapide brillant <-> givré cristallin
    const targetFrost = this.frosted ? 1 : 0;
    if (Math.abs(this.frostMix - targetFrost) > 0.005) {
      this.frostMix += (targetFrost - this.frostMix) * Math.min(1, step * 8.0);
      if (Math.abs(this.frostMix - targetFrost) < 0.01) {
        this.frostMix = targetFrost;
      }
      this._applyMaterialState();
    }

    // Petite animation de coulée quand on trempe dans la cire
    if (this._dipAnim > 0) {
      this._dipAnim = Math.max(0, this._dipAnim - step * 3.2);
      const s = 1 + Math.sin(this._dipAnim * Math.PI) * 0.06;
      this.shellMesh.scale.set(s, 1 / Math.sqrt(s), s);
      if (this._dipAnim === 0) {
        this.shellMesh.scale.set(1, 1, 1);
      }
    }

    // Retour doux de la coque tiède avec le squishy
    if (this.hasIntactShell() && !this.frosted && coreIsRecovering && this.shellGeo) {
      const pos = this.shellGeo.attributes.position.array;
      const rest = this.restShellPositions;
      const norm = this.restShellNormals;
      const extra = (this.layers - 1) * 0.013;
      let moved = false;

      for (let i = 0; i < rest.length; i += 3) {
        const tx = rest[i] + norm[i] * extra;
        const ty = Math.max(0.01, rest[i + 1] + norm[i + 1] * extra);
        const tz = rest[i + 2] + norm[i + 2] * extra;
        const dx = tx - pos[i];
        const dy = ty - pos[i + 1];
        const dz = tz - pos[i + 2];
        if (dx * dx + dy * dy + dz * dz > 1e-6) {
          pos[i] += dx * Math.min(1, step * 3.5);
          pos[i + 1] += dy * Math.min(1, step * 3.5);
          pos[i + 2] += dz * Math.min(1, step * 3.5);
          moved = true;
        }
      }
      if (moved) {
        this.shellGeo.attributes.position.needsUpdate = true;
        this.shellGeo.computeVertexNormals();
      }
    }

    // Physique des débris 3D sur la planche en bois (gravité + rebond + frottement)
    const floorY = 0.024;
    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      if (!shard.mesh.visible || shard.settled) continue;

      shard.life += step;
      shard.vel.y -= 11.4 * step;
      shard.mesh.position.addScaledVector(shard.vel, step);
      shard.mesh.rotation.x += shard.angVel.x * step;
      shard.mesh.rotation.y += shard.angVel.y * step;
      shard.mesh.rotation.z += shard.angVel.z * step;

      if (shard.mesh.position.y <= floorY) {
        shard.mesh.position.y = floorY;
        if (Math.abs(shard.vel.y) > 0.35) {
          shard.vel.y = -shard.vel.y * 0.34;
          shard.vel.x *= 0.8;
          shard.vel.z *= 0.8;
          shard.angVel.multiplyScalar(0.75);
        } else {
          shard.vel.y = 0;
          shard.vel.x *= 0.72;
          shard.vel.z *= 0.72;
          shard.angVel.multiplyScalar(0.6);
          // Pose l'écaille bien à plat sur la planche
          shard.mesh.rotation.x *= 0.78;
        }

        if (shard.vel.lengthSq() < 0.004 && shard.angVel.lengthSq() < 0.08) {
          shard.settled = true;
        }
      }

      if (shard.life > 6.0 || shard.mesh.position.y < -1.8) {
        shard.settled = true;
      }
    }
  }

  clearShards() {
    for (const s of this.shards) {
      s.mesh.visible = false;
      s.settled = true;
    }
  }

  reset() {
    this.layers = 0;
    this.frosted = false;
    this.frostMix = 0;
    this.crackCooldown = 0;
    this.intactCellCount = 0;
    this.shellMesh.visible = false;
    this.clearShards();
  }

  dispose() {
    for (const s of this.shards) {
      this.shardsGroup.remove(s.mesh);
    }
    this.shards.length = 0;
    for (const g of this.shardGeometries) g.dispose();
    this.scene.remove(this.shardsGroup);
    this.coreRoot.remove(this.shellMesh);
    if (this.shellGeo) this.shellGeo.dispose();
    this.shellMat.dispose();
    this.shardMat.dispose();
    this.frostTexture.dispose();
  }
}
