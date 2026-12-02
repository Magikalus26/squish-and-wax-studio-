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

  const bax = rf * -k1y;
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
  const x = Math.abs(px * 1.38);
  const y = py * 1.38 + 0.52;

  if (y + x > 1.0) {
    return (Math.hypot(x - 0.25, y - 0.75) - Math.SQRT2 / 4.0) / 1.38;
  }
  const d1 = x * x + (y - 1.0) * (y - 1.0);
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
 * Moteur de déformation temps réel à 3 comportements physiques distincts :
 *  - 'slow-rise' : mousse à mémoire de forme (retour très lent 5–7s, linéaire, sans rebond)
 *  - 'taba'      : gel silicone bonbon (aplatissement + gonflement latéral + retour rapide avec jiggle)
 *  - 'plastic'   : beurre & cire (déformation 100% permanente + bourrelets marqués)
 */
export class MeshDeformer {
  constructor(mesh, mode = 'slow-rise', attachments = []) {
    this.mesh = mesh;
    this.geometry = mesh.geometry;
    this.mode = mode; // 'slow-rise' | 'taba' | 'plastic'
    this.attachments = [];

    const posAttr = this.geometry.attributes.position;
    const normAttr = this.geometry.attributes.normal;
    this.vertexCount = posAttr.count;

    // Données de repos et d'état par sommet (zéro allocation par frame)
    this.restPositions = new Float32Array(posAttr.array);
    this.restNormals = new Float32Array(normAttr.array);
    this.velocities = new Float32Array(this.vertexCount * 3); // pour le jiggle Taba
    this.peakDisp = new Float32Array(this.vertexCount); // pour le slow-rise linéaire 5–7s

    this.geometry.computeBoundingBox();
    this.restCenter = new THREE.Vector3();
    this.geometry.boundingBox.getCenter(this.restCenter);
    this.restMaxY = this.geometry.boundingBox.max.y;

    this.dirty = false;
    this.hasDynamicMotion = false;
    this.maxSquishDepth = 0;

    this._tmpNorm = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._zAxis = new THREE.Vector3(0, 0, 1);
    this._yAxis = new THREE.Vector3(0, 1, 0);

    this._bindAttachments(attachments);
    this._updateAttachments();
  }

  isElasticLike() {
    return this.mode === 'slow-rise' || this.mode === 'taba';
  }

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
   * Déformation Squishy (Slow-Rise Mousse OU Taba Gel Silicone).
   */
  applySquish(localPoint, localNormal, radius = 0.56, strength = 0.36, dt = 0.016) {
    if (this.mode === 'taba') {
      return this._applyTabaSquish(localPoint, localNormal, radius * 1.15, strength * 1.12, dt);
    }

    // Mode Slow-Rise (mousse à mémoire de forme profonde et douce)
    const pos = this.geometry.attributes.position.array;
    const rest = this.restPositions;
    const restNorm = this.restNormals;
    const peak = this.peakDisp;

    const sigma = radius * 0.56;
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.25) * (radius * 2.25);
    const stepRate = Math.min(1, dt * 14);

    const cx = this.restCenter.x;
    const cy = this.restCenter.y * 0.6;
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

      let inX = -localNormal.x * 0.74 + (cx - rx) * 0.32;
      let inY = -localNormal.y * 0.74 + (cy - ry) * 0.32;
      let inZ = -localNormal.z * 0.74 + (cz - rz) * 0.32;
      const inLen = Math.hypot(inX, inY, inZ) || 1;
      inX /= inLen;
      inY /= inLen;
      inZ /= inLen;

      const dist = Math.sqrt(d2);
      const bulgeRing = Math.exp(-Math.pow((dist - radius * 0.96) / (radius * 0.44), 2));
      const bulgeAmt = bulgeRing * strength * 0.14;

      const indent = w * strength * 1.28;
      const targetX = rx + inX * indent + restNorm[i3] * bulgeAmt;
      const targetY = Math.max(0.015, ry + inY * indent + restNorm[i3 + 1] * bulgeAmt);
      const targetZ = rz + inZ * indent + restNorm[i3 + 2] * bulgeAmt;

      const nx = vx + (targetX - vx) * stepRate;
      const ny = Math.max(0.015, vy + (targetY - vy) * stepRate);
      const nz = vz + (targetZ - vz) * stepRate;

      pos[i3] = nx;
      pos[i3 + 1] = ny;
      pos[i3 + 2] = nz;

      const disp = Math.hypot(nx - rx, ny - ry, nz - rz);
      if (disp > peak[i]) {
        peak[i] = disp;
      }
      if (w > maxDepthNow) maxDepthNow = w;
    }

    this.dirty = true;
    this.hasDynamicMotion = true;
    this.maxSquishDepth = Math.max(this.maxSquishDepth, maxDepthNow);
    return maxDepthNow;
  }

  /**
   * Mode Taba Squishy : aplatit généreusement le gel et fait gonfler les côtés (conservation de volume gelée).
   */
  _applyTabaSquish(localPoint, localNormal, radius, strength, dt) {
    const pos = this.geometry.attributes.position.array;
    const rest = this.restPositions;
    const vel = this.velocities;

    const sigma = radius * 0.65;
    const twoSigmaSq = 2 * sigma * sigma;
    const stepRate = Math.min(1, dt * 19);

    const cx = this.restCenter.x;
    const cz = this.restCenter.z;

    let maxDepthNow = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const rx = rest[i3];
      const ry = rest[i3 + 1];
      const rz = rest[i3 + 2];

      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      const dx = rx - localPoint.x;
      const dy = ry - localPoint.y;
      const dz = rz - localPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;

      // Empreinte centrale d'aplatissement
      const wCore = Math.exp(-d2 / twoSigmaSq);

      // Champ d'étalement latéral sur tout le gel (plus fort à mi-hauteur et sur les flancs)
      const radX = rx - cx;
      const radZ = rz - cz;
      const radLen = Math.hypot(radX, radZ);
      const sideInfluence = Math.exp(-d2 / (twoSigmaSq * 3.8));
      const heightBelly = smoothstep(0.02, 0.22, ry) * (1.0 - smoothstep(this.restMaxY * 0.72, this.restMaxY * 1.05, ry) * 0.35);
      const radialPush = sideInfluence * heightBelly * strength * 0.56;

      let outX = 0;
      let outZ = 0;
      if (radLen > 1e-4) {
        outX = (radX / radLen) * radialPush;
        outZ = (radZ / radLen) * radialPush;
      }

      // Compression verticale franche + poussée le long de la normale
      const squashY = (wCore * 0.78 + sideInfluence * 0.28) * strength * 1.18 * smoothstep(0.02, 0.32, ry);
      const targetX = rx - localNormal.x * wCore * strength * 0.35 + outX;
      const targetY = Math.max(0.018, ry - squashY);
      const targetZ = rz - localNormal.z * wCore * strength * 0.35 + outZ;

      pos[i3] = vx + (targetX - vx) * stepRate;
      pos[i3 + 1] = Math.max(0.018, vy + (targetY - vy) * stepRate);
      pos[i3 + 2] = vz + (targetZ - vz) * stepRate;

      // Amortit les vitesses tant que le doigt maintient la pression
      vel[i3] *= 0.65;
      vel[i3 + 1] *= 0.65;
      vel[i3 + 2] *= 0.65;

      if (wCore > maxDepthNow) maxDepthNow = wCore;
    }

    this.dirty = true;
    this.hasDynamicMotion = true;
    this.maxSquishDepth = Math.max(this.maxSquishDepth, maxDepthNow);
    return maxDepthNow;
  }

  /**
   * Mode Beurre & Cire (Doigt) : déformation 100% permanente + bourrelet périphérique net.
   */
  applyPlasticPress(localPoint, localNormal, radius = 0.44, strength = 0.26, dt = 0.016) {
    const pos = this.geometry.attributes.position.array;
    const norm = this.geometry.attributes.normal.array;

    const sigma = radius * 0.50;
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.25) * (radius * 2.25);
    const rate = Math.min(1, dt * 11.5);

    let px = -localNormal.x * 0.84;
    let py = -localNormal.y * 0.84 - 0.20;
    let pz = -localNormal.z * 0.84;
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
      const floorFactor = smoothstep(0.02, 0.22, vy);
      const push = wCore * strength * rate * floorFactor;

      // Bourrelet renforcé autour de la zone creusée (déplacement de matière crémeuse)
      const rimDist = (dist - radius * 0.90) / (radius * 0.36);
      const wRim = Math.exp(-rimDist * rimDist) * smoothstep(0.04, 0.22, vy);
      const bulge = wRim * strength * 0.38 * rate;

      const nx = norm[i3];
      const ny = norm[i3 + 1];
      const nz = norm[i3 + 2];

      pos[i3] = vx + px * push + nx * bulge * 1.15;
      pos[i3 + 1] = Math.max(0.015, vy + py * push + Math.max(0.15, ny) * bulge);
      pos[i3 + 2] = vz + pz * push + nz * bulge * 1.15;

      movedEnergy += push + bulge;
    }

    this.dirty = true;
    return Math.min(1, movedEnergy * 0.08);
  }

  /**
   * Outil Presse / Tampon Sceau : aplatit en galette + grave un relief net (Étoile ou Cœur).
   */
  applyStampPress(centerXZ, stampBottomY, stampRadius = 0.66, motif = 'star', dt = 0.016) {
    const pos = this.geometry.attributes.position.array;
    const rest = this.restPositions;
    const peak = this.peakDisp;
    const vel = this.velocities;

    const cx = centerXZ.x;
    const cz = centerXZ.z;
    const spreadRate = Math.min(1, dt * 10.5);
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
        const u = dx / stampRadius;
        const v = -dz / stampRadius;

        const sdf = motif === 'heart' ? sdHeart(u, v) : sdStar5(u, v);
        const emblemRelief = smoothstep(0.06, -0.08, sdf) * 0.085;
        const ringRelief = Math.exp(-Math.pow((rn - 0.82) / 0.065, 2)) * 0.036;
        const edgeLip = smoothstep(0.88, 1.04, rn) * 0.045;

        const targetY = Math.max(0.11, stampBottomY + emblemRelief + ringRelief + edgeLip);

        if (vy > targetY) {
          const delta = (vy - targetY) * Math.min(1, dt * 22);
          pos[i3 + 1] = Math.max(0.02, vy - delta);
          contactAmount += delta;
          vel[i3 + 1] *= 0.5;
        }
      }

      if (rn > 0.72 && rn < 1.95 && r > 1e-4) {
        const rimBell = Math.exp(-Math.pow((rn - 1.12) / 0.34, 2));
        const heightMask = smoothstep(0.03, 0.26, vy);
        const depthPressure = smoothstep(this.restMaxY * 0.92, 0.16, stampBottomY);
        const pushOut = rimBell * heightMask * depthPressure * 0.062 * spreadRate;

        const invR = 1 / r;
        pos[i3] = vx + dx * invR * pushOut * 1.48;
        pos[i3 + 2] = vz + dz * invR * pushOut * 1.48;

        const lipLift = Math.exp(-Math.pow((rn - 1.14) / 0.18, 2)) * heightMask * depthPressure * 0.034 * spreadRate;
        pos[i3 + 1] = Math.min(this.restMaxY * 1.08, pos[i3 + 1] + lipLift);
      }

      if (this.mode === 'slow-rise') {
        const disp = Math.hypot(pos[i3] - rest[i3], pos[i3 + 1] - rest[i3 + 1], pos[i3 + 2] - rest[i3 + 2]);
        if (disp > peak[i]) peak[i] = disp;
      }
    }

    if (contactAmount > 0.0001 || stampBottomY < this.restMaxY) {
      this.dirty = true;
      if (this.isElasticLike()) {
        this.hasDynamicMotion = true;
      }
    }

    return Math.min(1, contactAmount * 0.22);
  }

  /**
   * Outil Couteau / Spatule : creuse un sillon profond et soulève un bourrelet crémeux sur les bords.
   */
  applyKnifeSlice(p0, p1, bladeWidth = 0.19, depth = 0.26) {
    const pos = this.geometry.attributes.position.array;
    const rest = this.restPositions;
    const peak = this.peakDisp;

    const sx = p1.x - p0.x;
    const sy = p1.y - p0.y;
    const sz = p1.z - p0.z;
    const segLenSq = sx * sx + sy * sy + sz * sz;
    if (segLenSq < 1e-6) return 0;

    const horizLen = Math.hypot(sx, sz) || 1;
    const sideX = -sz / horizLen;
    const sideZ = sx / horizLen;

    const maxRadius = bladeWidth * 2.6;
    const maxRadiusSq = maxRadius * maxRadius;

    let carvedAmount = 0;

    for (let i = 0; i < this.vertexCount; i++) {
      const i3 = i * 3;
      const vx = pos[i3];
      const vy = pos[i3 + 1];
      const vz = pos[i3 + 2];

      if (vy < 0.02) continue;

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

      const d2 = dx * dx + dy * dy * 0.45 + dz * dz;
      if (d2 > maxRadiusSq) continue;

      const dist = Math.sqrt(d2);
      const floorMask = smoothstep(0.02, 0.16, vy);
      const signedSide = dx * sideX + dz * sideZ >= 0 ? 1 : -1;

      if (dist < bladeWidth * 1.12) {
        const w = Math.exp(-Math.pow(dist / (bladeWidth * 0.56), 2));
        const cut = w * depth * 0.48 * floorMask;
        pos[i3 + 1] = Math.max(0.018, vy - cut);
        const spread = w * 0.04 * floorMask * signedSide;
        pos[i3] = vx + sideX * spread;
        pos[i3 + 2] = vz + sideZ * spread;
        carvedAmount += cut;
      } else {
        // Bourrelet marqué de matière déplacée de chaque côté de la lame
        const lip = Math.exp(-Math.pow((dist - bladeWidth * 1.48) / (bladeWidth * 0.46), 2));
        const lift = lip * depth * 0.19 * floorMask;
        pos[i3 + 1] = vy + lift;
        pos[i3] = vx + sideX * signedSide * lift * 0.92;
        pos[i3 + 2] = vz + sideZ * signedSide * lift * 0.92;
      }

      if (this.mode === 'slow-rise') {
        const disp = Math.hypot(pos[i3] - rest[i3], pos[i3 + 1] - rest[i3 + 1], pos[i3 + 2] - rest[i3 + 2]);
        if (disp > peak[i]) peak[i] = disp;
      }
    }

    if (carvedAmount > 0.0001) {
      this.dirty = true;
      if (this.isElasticLike()) {
        this.hasDynamicMotion = true;
      }
    }

    return Math.min(1, carvedAmount * 0.28);
  }

  /**
   * Mise à jour frame par frame selon le mode physique :
   *  - slow-rise : retour linéaire très lent (~5 à 7 secondes), sans aucun rebond
   *  - taba      : retour rapide avec ressort amorti (jiggle élastique silicone)
   *  - plastic   : aucun retour (100% permanent)
   */
  update(dt, isPressing = false) {
    const step = Math.min(dt, 0.045);

    if (this.mode === 'slow-rise' && this.hasDynamicMotion && !isPressing) {
      const pos = this.geometry.attributes.position.array;
      const rest = this.restPositions;
      const peak = this.peakDisp;

      let stillMoving = false;

      for (let i = 0; i < this.vertexCount; i++) {
        const i3 = i * 3;
        const ex = rest[i3] - pos[i3];
        const ey = rest[i3 + 1] - pos[i3 + 1];
        const ez = rest[i3 + 2] - pos[i3 + 2];
        const dist = Math.hypot(ex, ey, ez);

        if (dist > 0.0004) {
          // Interpolation linéaire douce sur ~6.0 secondes (entre 5 et 7s), zéro rebond
          const targetDuration = 6.0;
          const linearSpeed = Math.max(0.022, peak[i] / targetDuration);
          // Micro-adoucissement uniquement sur le dernier millimètre pour éviter un arrêt sec
          const finishEase = dist < 0.015 ? 0.35 + (dist / 0.015) * 0.65 : 1.0;
          const move = Math.min(dist, linearSpeed * finishEase * step);
          const ratio = move / dist;

          pos[i3] += ex * ratio;
          pos[i3 + 1] += ey * ratio;
          pos[i3 + 2] += ez * ratio;
          stillMoving = true;
        } else if (dist > 0) {
          pos[i3] = rest[i3];
          pos[i3 + 1] = rest[i3 + 1];
          pos[i3 + 2] = rest[i3 + 2];
          peak[i] = 0;
        }
      }

      this.dirty = true;
      if (!stillMoving) {
        this.hasDynamicMotion = false;
        this.maxSquishDepth = 0;
      }
    } else if (this.mode === 'taba' && this.hasDynamicMotion && !isPressing) {
      const pos = this.geometry.attributes.position.array;
      const rest = this.restPositions;
      const vel = this.velocities;

      // Double sous-pas pour un jiggle élastique parfaitement stable sur mobile
      const subSteps = 2;
      const h = step / subSteps;
      const stiffness = 88.0; // retour rapide et dynamique
      const damping = 5.8;    // sous-amorti => joli rebond élastique (jiggle)

      let energySq = 0;

      for (let s = 0; s < subSteps; s++) {
        energySq = 0;
        for (let i = 0; i < this.vertexCount; i++) {
          const i3 = i * 3;
          const ex = rest[i3] - pos[i3];
          const ey = rest[i3 + 1] - pos[i3 + 1];
          const ez = rest[i3 + 2] - pos[i3 + 2];

          const ax = ex * stiffness - vel[i3] * damping;
          const ay = ey * stiffness - vel[i3 + 1] * damping;
          const az = ez * stiffness - vel[i3 + 2] * damping;

          vel[i3] += ax * h;
          vel[i3 + 1] += ay * h;
          vel[i3 + 2] += az * h;

          pos[i3] += vel[i3] * h;
          let ny = pos[i3 + 1] + vel[i3 + 1] * h;
          if (ny < 0.015) {
            ny = 0.015;
            if (vel[i3 + 1] < 0) vel[i3 + 1] *= -0.3;
          }
          pos[i3 + 1] = ny;
          pos[i3 + 2] += vel[i3 + 2] * h;

          energySq +=
            ex * ex + ey * ey + ez * ez +
            (vel[i3] * vel[i3] + vel[i3 + 1] * vel[i3 + 1] + vel[i3 + 2] * vel[i3 + 2]) * 0.01;
        }
      }

      this.dirty = true;
      if (energySq < 0.0005) {
        pos.set(rest);
        vel.fill(0);
        this.hasDynamicMotion = false;
        this.maxSquishDepth = 0;
      }
    }

    if (this.dirty) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this._updateAttachments();
      this.dirty = false;
      return true;
    }
    return false;
  }

  reset() {
    const pos = this.geometry.attributes.position.array;
    pos.set(this.restPositions);
    this.velocities.fill(0);
    this.peakDisp.fill(0);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this._updateAttachments();
    this.dirty = false;
    this.hasDynamicMotion = false;
    this.maxSquishDepth = 0;
  }
}

/**
 * Système de coque de cire enrobée (1 à 5 couches), givrage mat et craquage en écailles 3D
 * avec physique de gravité sur la planche en bois.
 */
export class WaxShellSystem {
  constructor(parentScene, coreRoot, deformer, waxHexColor = '#ff9ec2') {
    this.scene = parentScene;
    this.coreRoot = coreRoot;
    this.deformer = deformer;
    this.maxLayers = 5;
    this.layers = 0;
    this.frosted = false;
    this.frostMix = 0; // transition visuelle 0 (brillant/tiède) -> 1 (mat/givré)
    this.crackStress = 0;

    this.baseColor = new THREE.Color(waxHexColor);
    this.frostTint = new THREE.Color('#f2f6ff');
    this.currentColor = this.baseColor.clone();

    // Groupe d'écailles brisées en coordonnées monde (tombent sur la planche à y = 0)
    this.shardsGroup = new THREE.Group();
    this.shardsGroup.name = 'WaxShardsGroup';
    this.scene.add(this.shardsGroup);
    this.shards = [];
    this.maxShards = 42;

    // Partition de la coque en ~54 plaques organiques de type Voronoï
    this.cells = [];
    this.intactCellCount = 0;
    this._buildVoronoiCells(54);

    // Géométrie dynamique de la coque intacte (1 seul draw call)
    const vertCount = deformer.vertexCount;
    this.shellGeo = new THREE.BufferGeometry();
    this.shellPositions = new Float32Array(vertCount * 3);
    this.shellGeo.setAttribute('position', new THREE.BufferAttribute(this.shellPositions, 3));

    this.shellMat = new THREE.MeshPhysicalMaterial({
      color: this.baseColor.clone(),
      roughness: 0.13,
      metalness: 0.0,
      clearcoat: 0.94,
      clearcoatRoughness: 0.09,
      ior: 1.48,
      sheen: 0.18,
      sheenColor: new THREE.Color('#ffffff'),
      sheenRoughness: 0.75,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });

    // Matériau partagé pour les écailles givrées qui se détachent
    this.shardMat = new THREE.MeshPhysicalMaterial({
      color: this.baseColor.clone().lerp(this.frostTint, 0.26),
      roughness: 0.72,
      metalness: 0.0,
      clearcoat: 0.06,
      sheen: 0.8,
      sheenColor: new THREE.Color('#eef6ff'),
      sheenRoughness: 0.85,
      side: THREE.DoubleSide,
    });

    this.shellMesh = new THREE.Mesh(this.shellGeo, this.shellMat);
    this.shellMesh.castShadow = true;
    this.shellMesh.receiveShadow = true;
    this.shellMesh.visible = false;
    this.shellMesh.name = 'WaxCoatingShell';
    this.coreRoot.add(this.shellMesh);

    this._tmpVec = new THREE.Vector3();
    this._tmpNorm = new THREE.Vector3();
  }

  /**
   * Partitionne les triangles de l'objet en plaques organiques bien réparties (échantillonnage farthest-point).
   */
  _buildVoronoiCells(cellCount) {
    const rest = this.deformer.restPositions;
    const vCount = this.deformer.vertexCount;
    const idxAttr = this.deformer.geometry.getIndex();
    const indices = idxAttr.array;

    // 1. Sélection de N graines espacées uniformément sur la surface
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
      restCentroid: new THREE.Vector3(),
    }));

    // 2. Attribution de chaque triangle à la graine la plus proche de son barycentre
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

    // Calcul du barycentre au repos pour chaque plaque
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
      cell.restCentroid.set(cx / n, cy / n, cz / n);
      cell.centroid.copy(cell.restCentroid);
    }
  }

  getThickness() {
    if (this.layers <= 0) return 0;
    return 0.022 + (this.layers - 1) * 0.017;
  }

  hasIntactShell() {
    return this.layers > 0 && this.intactCellCount > 0;
  }

  /**
   * Ajoute une couche de cire chaude (jusqu'à 5 couches) et répare / réchauffe la coque.
   */
  dipLayer() {
    if (this.layers >= this.maxLayers && this.intactCellCount === this.cells.length && !this.frosted) {
      return { layers: this.layers, changed: false };
    }

    this.layers = Math.min(this.maxLayers, this.layers + 1);
    this.frosted = false;
    this.frostMix = 0;
    this.crackStress = 0;

    // Chaque nouveau trempage referme proprement les fissures avec de la cire tiède
    for (const cell of this.cells) {
      cell.broken = cell.triangles.length === 0;
    }

    this._rebuildIndexBuffer();
    this.syncToCore();
    this._applyMaterialState();
    this.shellMesh.visible = true;

    return { layers: this.layers, changed: true };
  }

  /**
   * Bascule l'état Givrée (cassante et mate) / Tiède (molle et brillante).
   */
  toggleFrost() {
    if (!this.hasIntactShell()) return false;
    this.frosted = !this.frosted;
    this.crackStress = 0;
    return this.frosted;
  }

  /**
   * Reconstruit l'index buffer de la coque avec uniquement les plaques encore intactes.
   */
  _rebuildIndexBuffer() {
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
    this.shellMesh.visible = this.layers > 0 && intact > 0;
  }

  /**
   * Synchronise la surface de la coque avec la géométrie actuelle du cœur mou.
   */
  syncToCore() {
    if (!this.hasIntactShell()) return;

    const corePos = this.deformer.geometry.attributes.position.array;
    const coreNorm = this.deformer.geometry.attributes.normal.array;
    const out = this.shellPositions;
    const thickness = this.getThickness();
    const count = this.deformer.vertexCount;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const ny = coreNorm[i3 + 1];
      // Évite de traverser la planche en bois sous le dessous plat de l'objet
      const bottomClamp = corePos[i3 + 1] < 0.03 ? 0.15 : 1.0;
      out[i3] = corePos[i3] + coreNorm[i3] * thickness;
      out[i3 + 1] = Math.max(0.008, corePos[i3 + 1] + ny * thickness * bottomClamp);
      out[i3 + 2] = corePos[i3 + 2] + coreNorm[i3 + 2] * thickness;
    }

    this.shellGeo.attributes.position.needsUpdate = true;
    this.shellGeo.computeVertexNormals();
    this.shellGeo.computeBoundingSphere();
    this.shellGeo.computeBoundingBox();

    // Met à jour les barycentres des plaques intactes
    for (let c = 0; c < this.cells.length; c++) {
      const cell = this.cells[c];
      if (cell.broken) continue;
      const tris = cell.triangles;
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < tris.length; k++) {
        const vi = tris[k] * 3;
        cx += out[vi];
        cy += out[vi + 1];
        cz += out[vi + 2];
      }
      const n = tris.length;
      cell.centroid.set(cx / n, cy / n, cz / n);
    }
  }

  _applyMaterialState() {
    if (this.layers <= 0) return;

    const f = this.frostMix;
    // Couleur légèrement blanchie / givrée à froid
    this.currentColor.copy(this.baseColor).lerp(this.frostTint, f * 0.28);
    this.shellMat.color.copy(this.currentColor);

    // Transition brillant/tiède -> mat/givre
    this.shellMat.roughness = THREE.MathUtils.lerp(0.13, 0.72, f);
    this.shellMat.clearcoat = THREE.MathUtils.lerp(0.94, 0.06, f);
    this.shellMat.clearcoatRoughness = THREE.MathUtils.lerp(0.09, 0.75, f);
    this.shellMat.sheen = THREE.MathUtils.lerp(0.18, 0.85, f);

    const baseOpacity = 0.56 + (this.layers - 1) * 0.105;
    const finalOpacity = Math.min(0.99, baseOpacity + f * 0.12);
    this.shellMat.opacity = finalOpacity;
    this.shellMat.transparent = finalOpacity < 0.985;

    // Aligne la teinte des écailles tombantes
    this.shardMat.color.copy(this.baseColor).lerp(this.frostTint, 0.28);
  }

  /**
   * Teste si la zone pressée est couverte par de la cire givrée :
   *  - Résiste une fraction de seconde (~0.14s) avec micro-tension
   *  - Puis CRAQUE : détache les plaques touchées en écailles 3D tombant sur la planche !
   */
  interactFrostedShell(localPoint, radius = 0.38, dt = 0.016, quickCrack = false) {
    if (!this.hasIntactShell() || !this.frosted) {
      return { hasFrostedCover: false, resisting: false, crackedCount: 0 };
    }

    // Recherche des plaques intactes directement sous la zone touchée
    const candidates = [];
    for (let c = 0; c < this.cells.length; c++) {
      const cell = this.cells[c];
      if (cell.broken) continue;
      if (cell.centroid.y < 0.06 && localPoint.y > 0.22) continue;

      const d = cell.centroid.distanceTo(localPoint);
      if (d <= radius) {
        candidates.push({ cell, d });
      }
    }

    // Zone déjà fissurée -> laisse passer l'appui directement sur le squishy ou le beurre dessous
    if (candidates.length === 0) {
      this.crackStress = Math.max(0, this.crackStress - dt * 4);
      return { hasFrostedCover: false, resisting: false, crackedCount: 0 };
    }

    // Résistance brève avant la rupture (très satisfaisant tactilement)
    const resistDuration = quickCrack ? 0.035 : 0.13 + this.layers * 0.016;
    this.crackStress += dt / resistDuration;

    if (this.crackStress < 1.0) {
      return { hasFrostedCover: true, resisting: true, crackedCount: 0 };
    }

    // RUPTURE ! On détache toutes les plaques dans le rayon d'impact (max 4 pour un beau trou net)
    candidates.sort((a, b) => a.d - b.d);
    const toBreak = candidates.slice(0, Math.min(4, candidates.length));

    for (const item of toBreak) {
      item.cell.broken = true;
      this._spawnShardFromCell(item.cell, localPoint);
    }

    this._rebuildIndexBuffer();
    this.crackStress = 0.42;

    return {
      hasFrostedCover: true,
      resisting: false,
      crackedCount: toBreak.length,
    };
  }

  resetStress() {
    this.crackStress = 0;
  }

  /**
   * Construit une écaille 3D courbée avec vraie épaisseur à partir des triangles d'une plaque brisée.
   */
  _spawnShardFromCell(cell, impactLocalPoint) {
    const corePos = this.deformer.geometry.attributes.position.array;
    const coreNorm = this.deformer.geometry.attributes.normal.array;
    const outerPos = this.shellPositions;
    const tris = cell.triangles;
    const cx = cell.centroid.x;
    const cy = cell.centroid.y;
    const cz = cell.centroid.z;

    const shardPositions = [];
    // Face externe (coque) + face interne (contre-moule) pour donner une vraie épaisseur d'écaille
    for (let k = 0; k < tris.length; k += 3) {
      const a = tris[k] * 3;
      const b = tris[k + 1] * 3;
      const c = tris[k + 2] * 3;

      // Triangle extérieur centré sur le barycentre de l'écaille
      shardPositions.push(
        outerPos[a] - cx, outerPos[a + 1] - cy, outerPos[a + 2] - cz,
        outerPos[b] - cx, outerPos[b + 1] - cy, outerPos[b + 2] - cz,
        outerPos[c] - cx, outerPos[c + 1] - cy, outerPos[c + 2] - cz
      );

      // Triangle intérieur (ordre inversé) légèrement décalé vers l'intérieur
      shardPositions.push(
        corePos[a] - cx, corePos[a + 1] - cy, corePos[a + 2] - cz,
        corePos[c] - cx, corePos[c + 1] - cy, corePos[c + 2] - cz,
        corePos[b] - cx, corePos[b + 1] - cy, corePos[b + 2] - cz
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(shardPositions, 3));
    geo.computeVertexNormals();

    // Limite le pool d'écailles pour rester à 60 FPS sur mobile
    if (this.shards.length >= this.maxShards) {
      const oldest = this.shards.shift();
      this.shardsGroup.remove(oldest.mesh);
      oldest.mesh.geometry.dispose();
    }

    const mesh = new THREE.Mesh(geo, this.shardMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Position monde de départ (tient compte de l'animation éventuelle du root)
    this._tmpVec.set(cx, cy, cz);
    this.coreRoot.localToWorld(this._tmpVec);
    mesh.position.copy(this._tmpVec);

    // Impulsion vers l'extérieur + léger jaillissement au moment du craquage
    const sampleIdx = tris[0] * 3;
    this._tmpNorm.set(coreNorm[sampleIdx], coreNorm[sampleIdx + 1], coreNorm[sampleIdx + 2]).normalize();
    const awayX = cx - impactLocalPoint.x;
    const awayZ = cz - impactLocalPoint.z;
    const awayLen = Math.hypot(awayX, awayZ) || 1;

    const vel = new THREE.Vector3(
      this._tmpNorm.x * 0.85 + (awayX / awayLen) * (0.55 + Math.random() * 0.55),
      Math.max(0.45, this._tmpNorm.y * 0.9 + 0.55 + Math.random() * 0.45),
      this._tmpNorm.z * 0.85 + (awayZ / awayLen) * (0.55 + Math.random() * 0.55)
    );

    const angVel = new THREE.Vector3(
      (Math.random() - 0.5) * 11,
      (Math.random() - 0.5) * 11,
      (Math.random() - 0.5) * 11
    );

    this.shardsGroup.add(mesh);
    this.shards.push({
      mesh,
      vel,
      angVel,
      settled: false,
      life: 0,
    });
  }

  /**
   * Met à jour la transition visuelle de givrage et la gravité des écailles brisées.
   */
  update(dt, coreChanged = false) {
    const step = Math.min(dt, 0.04);

    // Animation douce brillant <-> givré mat
    const targetFrost = this.frosted ? 1 : 0;
    if (Math.abs(this.frostMix - targetFrost) > 0.002) {
      const rate = Math.min(1, step * 5.2);
      this.frostMix += (targetFrost - this.frostMix) * rate;
      if (Math.abs(this.frostMix - targetFrost) < 0.004) {
        this.frostMix = targetFrost;
      }
      this._applyMaterialState();
    }

    if (coreChanged && this.hasIntactShell()) {
      this.syncToCore();
    }

    // Physique simple des écailles de cire tombant sur la planche en bois (y = 0)
    const floorY = 0.028;
    for (let i = 0; i < this.shards.length; i++) {
      const shard = this.shards[i];
      if (shard.settled) continue;

      shard.life += step;
      shard.vel.y -= 10.2 * step;
      shard.mesh.position.addScaledVector(shard.vel, step);
      shard.mesh.rotation.x += shard.angVel.x * step;
      shard.mesh.rotation.y += shard.angVel.y * step;
      shard.mesh.rotation.z += shard.angVel.z * step;

      if (shard.mesh.position.y <= floorY) {
        shard.mesh.position.y = floorY;
        if (Math.abs(shard.vel.y) > 0.35) {
          shard.vel.y = -shard.vel.y * 0.24;
        } else {
          shard.vel.y = 0;
        }
        shard.vel.x *= 0.74;
        shard.vel.z *= 0.74;
        shard.angVel.multiplyScalar(0.68);

        if (shard.vel.lengthSq() < 0.003 && shard.angVel.lengthSq() < 0.05) {
          shard.settled = true;
        }
      }

      if (shard.life > 5.5 || shard.mesh.position.y < -1.5) {
        shard.settled = true;
      }
    }
  }

  clearShards() {
    for (const s of this.shards) {
      this.shardsGroup.remove(s.mesh);
      s.mesh.geometry.dispose();
    }
    this.shards.length = 0;
  }

  reset() {
    this.layers = 0;
    this.frosted = false;
    this.frostMix = 0;
    this.crackStress = 0;
    this.intactCellCount = 0;
    this.shellMesh.visible = false;
    this.clearShards();
  }

  dispose() {
    this.clearShards();
    this.scene.remove(this.shardsGroup);
    this.coreRoot.remove(this.shellMesh);
    this.shellGeo.dispose();
    this.shellMat.dispose();
    this.shardMat.dispose();
  }
}
