import * as THREE from 'three';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * SDF 2D d'une étoile kawaii à 5 branches (coordonnées normalisées dans [-1, 1], +y vers le haut).
 */
function sdStar5(px, py, r = 0.64, rf = 0.48) {
  const k1x = 0.809016994375;
  const k1y = -0.587785252292;
  const k2x = -k1x;
  const k2y = k1y;

  let x = Math.abs(px);
  let y = py;

  const d1 = 2.0 * Math.max(k1x * x + k1y * y, 0.0);
  x -= d1 * k1x;
  y -= d1 * k1y;

  const d2 = 2.0 * Math.max(k2x * x + k2y * y, 0.0);
  x -= d2 * k2x;
  y -= d2 * k2y;

  x = Math.abs(x);
  y -= r;

  const bax = rf * -k1y - 0.0;
  const bay = rf * k1x - 1.0;
  const baLenSq = bax * bax + bay * bay;
  const h = Math.max(0.0, Math.min(r, (x * bax + y * bay) / baLenSq));

  const dx = x - bax * h;
  const dy = y - bay * h;
  const sign = Math.sign(dy * bax - dx * bay);
  return Math.hypot(dx, dy) * sign;
}

/**
 * SDF 2D d'un cœur kawaii bien dodu (coordonnées normalisées, +y vers le haut).
 */
function sdHeart(px, py) {
  // Recadrage pour centrer le cœur dans le médaillon
  const x = Math.abs(px * 1.38);
  const y = py * 1.38 + 0.52;

  if (y + x > 1.0) {
    return (Math.hypot(x - 0.25, y - 0.75) - Math.SQRT2 / 4.0) / 1.38;
  }
  const d1 = (x - 0.0) * (x - 0.0) + (y - 1.0) * (y - 1.0);
  const m = 0.5 * Math.max(x + y, 0.0);
  const d2 = (x - m) * (x - m) + (y - m) * (y - m);
  return (Math.sqrt(Math.min(d1, d2)) * Math.sign(x - y)) / 1.38;
}

/**
 * Géométrie légère de copeau / lamelle enroulée pour l'outil Couteau.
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
      // Spirale douce en ruban
      const angle = u * Math.PI * 1.55;
      const radius = 0.055 + (1 - u) * 0.028;
      const x = Math.cos(angle) * radius - radius * 0.4;
      const y = Math.sin(angle) * radius;
      const z = v * (0.11 - u * 0.035);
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
 * Système léger de copeaux/lamelles tombant sur la planche avec physique simple.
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
    const s = 0.78 + Math.random() * 0.52;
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

      // Rebond doux et frottement sur la planche à découper (y = 0)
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

      // Sécurité si un copeau tombe hors de la planche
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
 * Moteur de déformation de maillage en temps réel optimisé CPU (zéro allocation par frame).
 */
export class MeshDeformer {
  constructor(mesh, mode = 'elastic', attachments = []) {
    this.mesh = mesh;
    this.geometry = mesh.geometry;
    this.mode = mode; // 'elastic' | 'plastic'
    this.attachments = [];

    const posAttr = this.geometry.attributes.position;
    const normAttr = this.geometry.attributes.normal;
    this.vertexCount = posAttr.count;

    // Copies de référence au repos
    this.restPositions = new Float32Array(posAttr.array);
    this.restNormals = new Float32Array(normAttr.array);
    this.memoryHold = new Float32Array(this.vertexCount);

    this.geometry.computeBoundingBox();
    this.restCenter = new THREE.Vector3();
    this.geometry.boundingBox.getCenter(this.restCenter);
    this.restMaxY = this.geometry.boundingBox.max.y;

    this.dirty = false;
    this.hasElasticDisplacement = false;
    this.maxSquishDepth = 0;

    // Vecteurs temporaires pré-alloués
    this._tmpPos = new THREE.Vector3();
    this._tmpNorm = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._zAxis = new THREE.Vector3(0, 0, 1);
    this._yAxis = new THREE.Vector3(0, 1, 0);

    this._bindAttachments(attachments);
    this._updateAttachments();
  }

  /**
   * Ancre les yeux, joues, sourire ou couronne de feuilles aux 4 sommets les plus proches.
   */
  _bindAttachments(attachments) {
    const rest = this.restPositions;
    const count = this.vertexCount;

    for (const att of attachments) {
      const target = att.anchorPos;
      const bestIdx = [-1, -1, -1, -1];
      const bestDistSq = [Infinity, Infinity, Infinity, Infinity];

      for (let i = 0; i < count; i++) {
        const dx = rest[i * 3] - target.x;
        const dy = rest[i * 3 + 1] - target.y;
        const dz = rest[i * 3 + 2] - target.z;
        const d2 = dx * dx + dy * dy + dz * dz;

        if (d2 < bestDistSq[3]) {
          let slot = 3;
          while (slot > 0 && d2 < bestDistSq[slot - 1]) {
            bestDistSq[slot] = bestDistSq[slot - 1];
            bestIdx[slot] = bestIdx[slot - 1];
            slot--;
          }
          bestDistSq[slot] = d2;
          bestIdx[slot] = i;
        }
      }

      const weights = new Float32Array(4);
      let wSum = 0;
      for (let k = 0; k < 4; k++) {
        const w = 1 / (Math.sqrt(bestDistSq[k]) + 0.025);
        weights[k] = w;
        wSum += w;
      }
      for (let k = 0; k < 4; k++) weights[k] /= wSum;

      this.attachments.push({
        object: att.object,
        indices: bestIdx,
        weights,
        surfacePush: att.surfacePush || 0.01,
        alignToNormal: att.alignToNormal !== false,
        upAlign: Boolean(att.upAlign),
        baseRotZ: att.object.rotation.z,
      });
    }
  }

  _updateAttachments() {
    if (this.attachments.length === 0) return;

    const pos = this.geometry.attributes.position.array;
    const norm = this.geometry.attributes.normal.array;

    for (let a = 0; a < this.attachments.length; a++) {
      const att = this.attachments[a];
      let px = 0, py = 0, pz = 0;
      let nx = 0, ny = 0, nz = 0;

      for (let k = 0; k < 4; k++) {
        const idx3 = att.indices[k] * 3;
        const w = att.weights[k];
        px += pos[idx3] * w;
        py += pos[idx3 + 1] * w;
        pz += pos[idx3 + 2] * w;
        nx += norm[idx3] * w;
        ny += norm[idx3 + 1] * w;
        nz += norm[idx3 + 2] * w;
      }

      this._tmpNorm.set(nx, ny, nz);
      if (this._tmpNorm.lengthSq() > 1e-6) {
        this._tmpNorm.normalize();
      } else {
        this._tmpNorm.set(0, 0, 1);
      }

      att.object.position.set(
        px + this._tmpNorm.x * att.surfacePush,
        py + this._tmpNorm.y * att.surfacePush,
        pz + this._tmpNorm.z * att.surfacePush
      );

      if (att.alignToNormal) {
        const refAxis = att.upAlign ? this._yAxis : this._zAxis;
        this._tmpQuat.setFromUnitVectors(refAxis, this._tmpNorm);
        att.object.quaternion.copy(this._tmpQuat);
        if (att.baseRotZ) {
          att.object.rotateZ(att.baseRotZ);
        }
      }
    }
  }

  /**
   * Mode 1 : Squishy élastique à mémoire de forme (courbe gaussienne douce + léger gonflement latéral).
   */
  applySquish(localPoint, localNormal, radius = 0.52, strength = 0.28, dt = 0.016) {
    const pos = this.geometry.attributes.position.array;
    const rest = this.restPositions;
    const restNorm = this.restNormals;
    const hold = this.memoryHold;

    const sigma = radius * 0.56;
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.2) * (radius * 2.2);
    const stepRate = Math.min(1, dt * 16);

    const cx = this.restCenter.x;
    const cy = this.restCenter.y * 0.65;
    const cz = this.restCenter.z;

    let maxDepthNow = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      const dx = vx - localPoint.x;
      const dy = vy - localPoint.y;
      const dz = vz - localPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > maxDistSq) continue;

      const rx = rest[i3];
      const ry = rest[i3 + 1];
      const rz = rest[i3 + 2];

      const w = Math.exp(-d2 / twoSigmaSq);

      // Direction d'enfoncement douce (normale d'impact + composante vers le cœur)
      let inX = -localNormal.x * 0.72 + (cx - rx) * 0.35;
      let inY = -localNormal.y * 0.72 + (cy - ry) * 0.35;
      let inZ = -localNormal.z * 0.72 + (cz - rz) * 0.35;
      const inLen = Math.hypot(inX, inY, inZ) || 1;
      inX /= inLen;
      inY /= inLen;
      inZ /= inLen;

      // Léger bourrelet moelleux autour de la zone pressée
      const dist = Math.sqrt(d2);
      const bulgeRing = Math.exp(-Math.pow((dist - radius * 0.92) / (radius * 0.42), 2));
      const bulgeAmt = bulgeRing * strength * 0.16;

      // Cible de déformation bornée pour ne jamais retourner le maillage
      const indent = w * strength * 1.15;
      const targetX = rx + inX * indent + restNorm[i3] * bulgeAmt;
      const targetY = Math.max(0.015, ry + inY * indent + restNorm[i3 + 1] * bulgeAmt);
      const targetZ = rz + inZ * indent + restNorm[i3 + 2] * bulgeAmt;

      // On enfonce doucement vers la cible (sans repousser si déjà plus enfoncé ce frame)
      pos[i3] += (targetX - vx) * stepRate;
      pos[i3 + 1] = Math.max(0.015, vy + (targetY - vy) * stepRate);
      pos[i3 + 2] += (targetZ - vz) * stepRate;

      // Mémoire de forme plus longue là où la pression est la plus forte
      if (w > hold[i]) {
        hold[i] = Math.min(1, w * 1.15);
      }
      if (w > maxDepthNow) maxDepthNow = w;
    }

    this.dirty = true;
    this.hasElasticDisplacement = true;
    this.maxSquishDepth = Math.max(this.maxSquishDepth, maxDepthNow);
    return maxDepthNow;
  }

  /**
   * Mode 2 (Doigt) : Déformation plastique permanente + gonflement des bords (conservation de volume).
   */
  applyPlasticPress(localPoint, localNormal, radius = 0.42, strength = 0.22, dt = 0.016) {
    const pos = this.geometry.attributes.position.array;
    const norm = this.geometry.attributes.normal.array;

    const sigma = radius * 0.52;
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.15) * (radius * 2.15);
    const rate = Math.min(1, dt * 11);

    // Direction principale d'enfoncement (normale d'impact légèrement orientée vers le bas)
    let px = -localNormal.x * 0.85;
    let py = -localNormal.y * 0.85 - 0.18;
    let pz = -localNormal.z * 0.85;
    const plen = Math.hypot(px, py, pz) || 1;
    px /= plen;
    py /= plen;
    pz /= plen;

    let movedEnergy = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      const dx = vx - localPoint.x;
      const dy = vy - localPoint.y;
      const dz = vz - localPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > maxDistSq) continue;

      const dist = Math.sqrt(d2);
      const wCore = Math.exp(-d2 / twoSigmaSq);

      // Limite d'écrasement douce proche de la planche
      const floorFactor = smoothstep(0.02, 0.22, vy);
      const push = wCore * strength * rate * floorFactor;

      // Anneau de bourrelet périphérique (conservation de volume simulée)
      const rimDist = (dist - radius * 0.92) / (radius * 0.36);
      const wRim = Math.exp(-rimDist * rimDist) * smoothstep(0.05, 0.25, vy);
      const bulge = wRim * strength * 0.26 * rate;

      const nx = norm[i3];
      const ny = norm[i3 + 1];
      const nz = norm[i3 + 2];

      pos[i3] = vx + px * push + nx * bulge;
      pos[i3 + 1] = Math.max(0.015, vy + py * push + Math.max(0, ny) * bulge);
      pos[i3 + 2] = vz + pz * push + nz * bulge;

      movedEnergy += push + bulge;
    }

    this.dirty = true;
    return Math.min(1, movedEnergy * 0.08);
  }

  /**
   * Outil Presse / Tampon Sceau : aplatit la matière en galette + grave un relief net (Étoile ou Cœur).
   */
  applyStampPress(centerXZ, stampBottomY, stampRadius = 0.56, motif = 'star', dt = 0.016) {
    const pos = this.geometry.attributes.position.array;
    const hold = this.memoryHold;
    const cx = centerXZ.x;
    const cz = centerXZ.z;
    const spreadRate = Math.min(1, dt * 10);
    const outerLimit = stampRadius * 2.15;

    let contactAmount = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      if (vy < 0.02) continue;

      const dx = vx - cx;
      const dz = vz - cz;
      const r = Math.hypot(dx, dz);
      if (r > outerLimit) continue;

      const rn = r / stampRadius;

      if (rn <= 1.04) {
        // Coordonnées locales du sceau (+v vers le haut de l'écran)
        const u = dx / stampRadius;
        const v = -dz / stampRadius;

        const sdf = motif === 'heart' ? sdHeart(u, v) : sdStar5(u, v);

        // Motif central en relief positif + fin filet circulaire traditionnel du sceau
        const emblemRelief = smoothstep(0.06, -0.08, sdf) * 0.082;
        const ringRelief = Math.exp(-Math.pow((rn - 0.82) / 0.065, 2)) * 0.036;
        const edgeLip = smoothstep(0.88, 1.04, rn) * 0.045;

        const targetY = Math.max(0.11, stampBottomY + emblemRelief + ringRelief + edgeLip);

        if (vy > targetY) {
          const delta = (vy - targetY) * Math.min(1, dt * 22);
          pos[i3 + 1] = Math.max(0.02, vy - delta);
          contactAmount += delta;

          if (this.mode === 'elastic') {
            hold[i] = Math.min(1, Math.max(hold[i], 0.88));
          }
        }
      }

      // Effet galette : la matière déplacée s'étale et gonfle en joli bourrelet brillant autour du sceau
      if (rn > 0.72 && rn < 1.95 && r > 1e-4) {
        const rimBell = Math.exp(-Math.pow((rn - 1.12) / 0.34, 2));
        const heightMask = smoothstep(0.03, 0.26, vy);
        const depthPressure = smoothstep(this.restMaxY * 0.92, 0.16, stampBottomY);
        const pushOut = rimBell * heightMask * depthPressure * 0.055 * spreadRate;

        const invR = 1 / r;
        pos[i3] = vx + dx * invR * pushOut * 1.45;
        pos[i3 + 2] = vz + dz * invR * pushOut * 1.45;

        // Léger renflement vers le haut formant le rebord classique du cachet de cire
        const lipLift = Math.exp(-Math.pow((rn - 1.14) / 0.18, 2)) * heightMask * depthPressure * 0.028 * spreadRate;
        pos[i3 + 1] = Math.min(this.restMaxY * 1.06, pos[i3 + 1] + lipLift);

        if (this.mode === 'elastic' && rimBell > 0.25) {
          hold[i] = Math.min(1, Math.max(hold[i], rimBell * 0.7));
        }
      }
    }

    if (contactAmount > 0.0001 || stampBottomY < this.restMaxY) {
      this.dirty = true;
      if (this.mode === 'elastic') {
        this.hasElasticDisplacement = true;
      }
    }

    return Math.min(1, contactAmount * 0.22);
  }

  /**
   * Outil Couteau / Spatule : creuse un sillon net le long du segment de glissement
   * et soulève de fins bourrelets latéraux.
   */
  applyKnifeSlice(p0, p1, bladeWidth = 0.19, depth = 0.24) {
    const pos = this.geometry.attributes.position.array;
    const hold = this.memoryHold;

    const sx = p1.x - p0.x;
    const sy = p1.y - p0.y;
    const sz = p1.z - p0.z;
    const segLenSq = sx * sx + sy * sy + sz * sz;
    if (segLenSq < 1e-6) return 0;

    // Direction horizontale pour repousser les lèvres du sillon de part et d'autre
    const horizLen = Math.hypot(sx, sz) || 1;
    const sideX = -sz / horizLen;
    const sideZ = sx / horizLen;

    const maxRadius = bladeWidth * 2.4;
    const maxRadiusSq = maxRadius * maxRadius;

    let carvedAmount = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      if (vy < 0.02) continue;

      // Projection sur le segment [p0, p1]
      const t = Math.max(
        0,
        Math.min(1, ((vx - p0.x) * sx + (vy - p0.y) * sy + (vz - p0.z) * sz) / segLenSq)
      );
      const qx = p0.x + sx * t;
      const qy = p0.y + sy * t;
      const qz = p0.z + sz * t;

      const dx = vx - qx;
      const dy = vy - qy;
      const dz = vz - qz;

      // Distance légèrement privilégiée sur le plan XZ pour un sillon franc du haut vers le bas
      const d2 = dx * dx + dy * dy * 0.45 + dz * dz;
      if (d2 > maxRadiusSq) continue;

      const dist = Math.sqrt(d2);
      const floorMask = smoothstep(0.02, 0.16, vy);
      const signedSide = (dx * sideX + dz * sideZ) >= 0 ? 1 : -1;

      if (dist < bladeWidth * 1.15) {
        // Sillon profond en V arrondi
        const w = Math.exp(-Math.pow(dist / (bladeWidth * 0.58), 2));
        const cut = w * depth * 0.46 * floorMask;
        pos[i3 + 1] = Math.max(0.018, vy - cut);
        // Léger écartement des parois du sillon
        const spread = w * 0.032 * floorMask * signedSide;
        pos[i3] = vx + sideX * spread;
        pos[i3 + 2] = vz + sideZ * spread;
        carvedAmount += cut;

        if (this.mode === 'elastic') {
          hold[i] = Math.min(1, Math.max(hold[i], w));
        }
      } else {
        // Petit rebord roulé de beurre/cire sur les côtés du sillon
        const lip = Math.exp(-Math.pow((dist - bladeWidth * 1.45) / (bladeWidth * 0.42), 2));
        const lift = lip * depth * 0.11 * floorMask;
        pos[i3 + 1] = vy + lift;
        pos[i3] = vx + sideX * signedSide * lift * 0.7;
        pos[i3 + 2] = vz + sideZ * signedSide * lift * 0.7;
      }
    }

    if (carvedAmount > 0.0001) {
      this.dirty = true;
      if (this.mode === 'elastic') {
        this.hasElasticDisplacement = true;
      }
    }

    return Math.min(1, carvedAmount * 0.28);
  }

  /**
   * Mise à jour frame par frame : retour lent à mémoire de forme (Squishy) + normales + accessoires.
   */
  update(dt, isPressing = false) {
    const step = Math.min(dt, 0.05);

    if (this.mode === 'elastic' && this.hasElasticDisplacement) {
      const pos = this.geometry.attributes.position.array;
      const rest = this.restPositions;
      const hold = this.memoryHold;

      let maxErrSq = 0;

      for (let i = 0; i < this.vertexCount; i++) {
        const i3 = i * 3;

        // Décroissance douce du "souvenir" de compression
        if (!isPressing && hold[i] > 0) {
          hold[i] = Math.max(0, hold[i] - step * 1.15);
        }

        const ex = rest[i3] - pos[i3];
        const ey = rest[i3 + 1] - pos[i3 + 1];
        const ez = rest[i3 + 2] - pos[i3 + 2];
        const errSq = ex * ex + ey * ey + ez * ez;

        if (errSq > 1e-7) {
          // Effet mousse à mémoire de forme : lent et onctueux au début, puis doux retour final
          const slowFactor = 1.0 - 0.72 * hold[i];
          const k = Math.min(1, step * (isPressing ? 0.55 : 1.75) * slowFactor);
          pos[i3] += ex * k;
          pos[i3 + 1] += ey * k;
          pos[i3 + 2] += ez * k;
          if (errSq > maxErrSq) maxErrSq = errSq;
        } else if (errSq > 0) {
          pos[i3] = rest[i3];
          pos[i3 + 1] = rest[i3 + 1];
          pos[i3 + 2] = rest[i3 + 2];
        }
      }

      this.dirty = true;
      if (maxErrSq < 1e-6 && !isPressing) {
        this.hasElasticDisplacement = false;
        this.maxSquishDepth = 0;
      }
    }

    if (this.dirty) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this._updateAttachments();
      this.dirty = false;
    }
  }

  /**
   * Réinitialise instantanément le maillage dans son état neuf.
   */
  reset() {
    const pos = this.geometry.attributes.position.array;
    pos.set(this.restPositions);
    this.memoryHold.fill(0);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this._updateAttachments();
    this.dirty = false;
    this.hasElasticDisplacement = false;
    this.maxSquishDepth = 0;
  }
}
