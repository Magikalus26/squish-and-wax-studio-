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
 * Moteur de déformation multi-maillages temps réel :
 *  - Zéro repli / zéro trou noir grâce au bornage strict de profondeur par sommet
 *  - Écrasement global (Squash & Stretch sur X/Z) en plus du creux sous le doigt
 *  - 3 comportements nets :
 *      1) 'slow-rise' : mousse lente (~5.5s de retour linéaire fluide, zéro rebond)
 *      2) 'taba'      : gel silicone bonbon (aplatissement + gonflement X/Z + jiggle rapide)
 *      3) 'plastic'   : beurre & cire (100% permanent + bourrelets périphériques)
 */
export class MeshDeformer {
  constructor(deformableMeshes, mode = 'taba', attachments = []) {
    this.meshes = Array.isArray(deformableMeshes) ? deformableMeshes : [deformableMeshes];
    this.mode = mode; // 'slow-rise' | 'taba' | 'plastic'
    this.attachments = [];

    // Boîte englobante globale de l'objet assemblé
    const totalBox = new THREE.Box3();
    this.parts = this.meshes.map((mesh) => {
      const geo = mesh.geometry;
      geo.computeBoundingBox();
      totalBox.union(geo.boundingBox);

      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const count = posAttr.count;

      return {
        mesh,
        geometry: geo,
        vertexCount: count,
        restPositions: new Float32Array(posAttr.array),
        restNormals: new Float32Array(normAttr.array),
        // Déplacement local (indépendant du squash global pour éviter tout repli!)
        localOffsets: new Float32Array(count * 3),
        localPeak: new Float32Array(count),
        localVelocities: new Float32Array(count * 3),
        dirty: false,
      };
    });

    this.restCenter = new THREE.Vector3();
    totalBox.getCenter(this.restCenter);
    this.restMaxY = totalBox.max.y;

    // Écrasement global Squash & Stretch (élargissement X/Z + tassement Y)
    this.squash = 0;
    this.squashPeak = 0;
    this.squashVel = 0;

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
    for (const att of attachments) {
      const partIndex = Math.min(this.parts.length - 1, att.meshIndex || 0);
      const part = this.parts[partIndex];
      const rest = part.restPositions;
      const count = part.vertexCount;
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
        partIndex,
        indices: bestIdx,
        weights,
        surfacePush: att.surfacePush || 0.012,
        alignToNormal: att.alignToNormal !== false,
        upAlign: Boolean(att.upAlign),
        baseRotZ: att.object.rotation.z,
      });
    }
  }

  _updateAttachments() {
    if (this.attachments.length === 0) return;

    for (let a = 0; a < this.attachments.length; a++) {
      const att = this.attachments[a];
      const part = this.parts[att.partIndex];
      const pos = part.geometry.attributes.position.array;
      const norm = part.geometry.attributes.normal.array;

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
   * Recompose les positions finales de chaque partie = (position de repos + creux local borné)
   * transformées par le Squash & Stretch global (élargissement X/Z + tassement Y).
   */
  _bakeElasticPositions() {
    const cx = this.restCenter.x;
    const cz = this.restCenter.z;

    // Squash & Stretch global conservant le volume : tassement Y + élargissement net sur X et Z !
    const sq = this.squash;
    const scaleY = Math.max(0.62, 1.0 - sq * 0.32);
    const scaleXZ = 1.0 + sq * 0.24;

    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      const pos = part.geometry.attributes.position.array;
      const rest = part.restPositions;
      const off = part.localOffsets;

      for (let i = 0; i < part.vertexCount; i++) {
        const i3 = i * 3;
        const bx = rest[i3] + off[i3];
        const by = Math.max(0.012, rest[i3 + 1] + off[i3 + 1]);
        const bz = rest[i3 + 2] + off[i3 + 2];

        // Applique l'écrasement global proprement autour de la base (y = 0)
        pos[i3] = cx + (bx - cx) * scaleXZ;
        pos[i3 + 1] = Math.max(0.01, by * scaleY);
        pos[i3 + 2] = cz + (bz - cz) * scaleXZ;
      }

      part.geometry.attributes.position.needsUpdate = true;
      part.geometry.computeVertexNormals();
      part.dirty = false;
    }

    this._updateAttachments();
  }

  /**
   * Mode Squishy (Slow-Rise Mousse & Taba Gel) :
   *  - Profondeur d'enfoncement strictement bornée (zéro repli / zéro trou noir !)
   *  - Élargissement global de tout l'objet sur X et Z (Squash & Stretch) en plus du creux sous le doigt
   */
  applySquish(localPoint, localNormal, radius = 0.58, strength = 0.24, dt = 0.016) {
    const isTaba = this.mode === 'taba';
    const sigma = radius * 0.65; // large gaussienne ultra lisse (évite tout pli brutal)
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.2) * (radius * 2.2);
    const stepRate = Math.min(1, dt * (isTaba ? 16 : 11));

    // Direction d'enfoncement lisse (privilégie la verticale douce pour ne jamais croiser les faces)
    let dirX = -localNormal.x * 0.45;
    let dirY = -Math.max(0.45, Math.abs(localNormal.y)) * 0.9;
    let dirZ = -localNormal.z * 0.45;
    const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
    dirX /= dLen;
    dirY /= dLen;
    dirZ /= dLen;

    // Écrasement global Squash & Stretch : appui => tout l'objet s'aplatit et s'élargit en X & Z
    const targetSquash = isTaba ? 0.85 * Math.min(1, strength * 3.8) : 0.62 * Math.min(1, strength * 3.5);
    this.squash += (targetSquash - this.squash) * Math.min(1, dt * (isTaba ? 11 : 7));
    this.squashPeak = Math.max(this.squashPeak, this.squash);
    this.squashVel *= 0.6;

    let maxDepthNow = 0;

    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      const rest = part.restPositions;
      const off = part.localOffsets;
      const peak = part.localPeak;
      const vel = part.localVelocities;

      for (let i = 0; i < part.vertexCount; i++) {
        const i3 = i * 3;
        const rx = rest[i3];
        const ry = rest[i3 + 1];
        const rz = rest[i3 + 2];

        const dx = rx - localPoint.x;
        const dy = ry - localPoint.y;
        const dz = rz - localPoint.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > maxDistSq) continue;

        const w = Math.exp(-d2 / twoSigmaSq);
        // Borne stricte proportionnelle à la hauteur du sommet (impossible de traverser le fond!)
        const safeMaxDepth = Math.min(isTaba ? 0.22 : 0.25, Math.max(0.02, (ry - 0.04) * 0.45));
        const indent = Math.min(safeMaxDepth, w * strength * 0.95);

        const targetOx = dirX * indent;
        const targetOy = dirY * indent;
        const targetOz = dirZ * indent;

        off[i3] += (targetOx - off[i3]) * stepRate;
        off[i3 + 1] += (targetOy - off[i3 + 1]) * stepRate;
        off[i3 + 2] += (targetOz - off[i3 + 2]) * stepRate;

        // Clamp final anti-repli
        const len = Math.hypot(off[i3], off[i3 + 1], off[i3 + 2]);
        if (len > safeMaxDepth && len > 1e-6) {
          const s = safeMaxDepth / len;
          off[i3] *= s;
          off[i3 + 1] *= s;
          off[i3 + 2] *= s;
        }

        if (len > peak[i]) peak[i] = len;
        vel[i3] *= 0.6;
        vel[i3 + 1] *= 0.6;
        vel[i3 + 2] *= 0.6;

        if (w > maxDepthNow) maxDepthNow = w;
      }
      part.dirty = true;
    }

    this.hasDynamicMotion = true;
    this.maxSquishDepth = Math.max(this.maxSquishDepth, Math.max(maxDepthNow, this.squash));
    this._bakeElasticPositions();
    return Math.min(1, Math.max(maxDepthNow, this.squash));
  }

  /**
   * Mode Beurre & Cire (Doigt) : déformation 100% permanente + bourrelet périphérique net (bornée sans trous).
   */
  applyPlasticPress(localPoint, localNormal, radius = 0.44, strength = 0.24, dt = 0.016) {
    const sigma = radius * 0.52;
    const twoSigmaSq = 2 * sigma * sigma;
    const maxDistSq = (radius * 2.25) * (radius * 2.25);
    const rate = Math.min(1, dt * 10);

    let px = -localNormal.x * 0.72;
    let py = -Math.max(0.35, localNormal.y) * 0.9;
    let pz = -localNormal.z * 0.72;
    const plen = Math.hypot(px, py, pz) || 1;
    px /= plen;
    py /= plen;
    pz /= plen;

    let movedEnergy = 0;

    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      const pos = part.geometry.attributes.position.array;
      const rest = part.restPositions;
      const norm = part.geometry.attributes.normal.array;

      for (let i = 0; i < part.vertexCount; i++) {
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
        const floorFactor = smoothstep(0.06, 0.26, vy);
        const push = wCore * strength * rate * floorFactor;

        // Bourrelet crémeux autour de la zone creusée
        const rimDist = (dist - radius * 0.92) / (radius * 0.38);
        const wRim = Math.exp(-rimDist * rimDist) * smoothstep(0.06, 0.24, vy);
        const bulge = wRim * strength * 0.34 * rate;

        let nx = vx + px * push + norm[i3] * bulge;
        let ny = Math.max(0.04, vy + py * push + Math.max(0.15, norm[i3 + 1]) * bulge);
        let nz = vz + pz * push + norm[i3 + 2] * bulge;

        // Borne anti-repli par rapport au repos
        const disp = Math.hypot(nx - rest[i3], ny - rest[i3 + 1], nz - rest[i3 + 2]);
        const maxDisp = 0.44;
        if (disp > maxDisp) {
          const s = maxDisp / disp;
          nx = rest[i3] + (nx - rest[i3]) * s;
          ny = Math.max(0.04, rest[i3 + 1] + (ny - rest[i3 + 1]) * s);
          nz = rest[i3 + 2] + (nz - rest[i3 + 2]) * s;
        }

        pos[i3] = nx;
        pos[i3 + 1] = ny;
        pos[i3 + 2] = nz;
        movedEnergy += push + bulge;
      }

      part.dirty = true;
    }

    return Math.min(1, movedEnergy * 0.08);
  }

  /**
   * Outil Presse / Tampon Sceau : aplatit en galette + grave un relief net (Étoile ou Cœur).
   */
  applyStampPress(centerXZ, stampBottomY, stampRadius = 0.66, motif = 'star', dt = 0.016) {
    const cx = centerXZ.x;
    const cz = centerXZ.z;
    const spreadRate = Math.min(1, dt * 10);
    const outerLimit = stampRadius * 2.15;

    if (this.isElasticLike()) {
      // Sur un squishy, le sceau écrase aussi globalement en X/Z
      const depthRatio = smoothstep(this.restMaxY, 0.22, stampBottomY);
      this.squash = Math.max(this.squash, depthRatio * 0.72);
      this.squashPeak = Math.max(this.squashPeak, this.squash);
      this.hasDynamicMotion = true;
      this._bakeElasticPositions();
      return depthRatio;
    }

    let contactAmount = 0;

    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      const pos = part.geometry.attributes.position.array;

      for (let i = 0; i < part.vertexCount; i++) {
        const i3 = i * 3;
        const vx = pos[i3];
        const vy = pos[i3 + 1];
        const vz = pos[i3 + 2];
        if (vy < 0.025) continue;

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
            pos[i3 + 1] = Math.max(0.03, vy - delta);
            contactAmount += delta;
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
      }
      part.dirty = true;
    }

    return Math.min(1, contactAmount * 0.22);
  }

  /**
   * Outil Couteau / Spatule : sillon net + bourrelets crémeux sur les côtés.
   */
  applyKnifeSlice(p0, p1, bladeWidth = 0.19, depth = 0.26) {
    if (this.isElasticLike()) {
      // Sur un squishy, la lame crée un léger pli rebondissant sans déchirer
      const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
      return this.applySquish(mid, new THREE.Vector3(0, 1, 0), 0.44, 0.18, 0.025);
    }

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

    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      const pos = part.geometry.attributes.position.array;

      for (let i = 0; i < part.vertexCount; i++) {
        const i3 = i * 3;
        const vx = pos[i3];
        const vy = pos[i3 + 1];
        const vz = pos[i3 + 2];
        if (vy < 0.04) continue;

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
        const floorMask = smoothstep(0.04, 0.18, vy);
        const signedSide = dx * sideX + dz * sideZ >= 0 ? 1 : -1;

        if (dist < bladeWidth * 1.12) {
          const w = Math.exp(-Math.pow(dist / (bladeWidth * 0.56), 2));
          const cut = w * depth * 0.46 * floorMask;
          pos[i3 + 1] = Math.max(0.04, vy - cut);
          const spread = w * 0.036 * floorMask * signedSide;
          pos[i3] = vx + sideX * spread;
          pos[i3 + 2] = vz + sideZ * spread;
          carvedAmount += cut;
        } else {
          // Bourrelet crémeux de matière déplacée
          const lip = Math.exp(-Math.pow((dist - bladeWidth * 1.48) / (bladeWidth * 0.46), 2));
          const lift = lip * depth * 0.18 * floorMask;
          pos[i3 + 1] = vy + lift;
          pos[i3] = vx + sideX * signedSide * lift * 0.88;
          pos[i3 + 2] = vz + sideZ * signedSide * lift * 0.88;
        }
      }

      part.dirty = true;
    }

    return Math.min(1, carvedAmount * 0.28);
  }

  /**
   * Mise à jour frame par frame :
   *  - slow-rise : retour linéaire très lent et fluide (~5.5s) vers la forme parfaite, zéro rebond
   *  - taba      : retour rapide avec jiggle élastique (ressort amorti) sur le squash global + creux
   *  - plastic   : 100% permanent
   */
  update(dt, isPressing = false) {
    const step = Math.min(dt, 0.045);

    if (this.mode === 'slow-rise' && this.hasDynamicMotion && !isPressing) {
      let stillMoving = false;
      const targetDuration = 5.5;

      // Retour linéaire lent du Squash & Stretch global
      if (this.squash > 0.0005) {
        const sqSpeed = Math.max(0.04, this.squashPeak / targetDuration);
        this.squash = Math.max(0, this.squash - sqSpeed * step);
        stillMoving = true;
      } else {
        this.squash = 0;
        this.squashPeak = 0;
      }

      // Retour linéaire lent des creux locaux
      for (let p = 0; p < this.parts.length; p++) {
        const part = this.parts[p];
        const off = part.localOffsets;
        const peak = part.localPeak;

        for (let i = 0; i < part.vertexCount; i++) {
          const i3 = i * 3;
          const ox = off[i3];
          const oy = off[i3 + 1];
          const oz = off[i3 + 2];
          const dist = Math.hypot(ox, oy, oz);

          if (dist > 0.0004) {
            const linSpeed = Math.max(0.018, peak[i] / targetDuration);
            const move = Math.min(dist, linSpeed * step);
            const keep = (dist - move) / dist;
            off[i3] *= keep;
            off[i3 + 1] *= keep;
            off[i3 + 2] *= keep;
            stillMoving = true;
          } else if (dist > 0) {
            off[i3] = 0;
            off[i3 + 1] = 0;
            off[i3 + 2] = 0;
            peak[i] = 0;
          }
        }
      }

      this._bakeElasticPositions();
      if (!stillMoving) {
        this.hasDynamicMotion = false;
        this.maxSquishDepth = 0;
      }
      return true;
    }

    if (this.mode === 'taba' && this.hasDynamicMotion && !isPressing) {
      const subSteps = 2;
      const h = step / subSteps;
      const stiffness = 115.0;
      const damping = 6.8;

      let energy = 0;

      for (let s = 0; s < subSteps; s++) {
        // Jiggle du Squash & Stretch global (effet gelée bonbon ultra satisfaisant)
        const sqAcc = -this.squash * stiffness - this.squashVel * damping;
        this.squashVel += sqAcc * h;
        this.squash += this.squashVel * h;
        this.squash = Math.max(-0.18, Math.min(0.92, this.squash));

        energy = Math.abs(this.squash) + Math.abs(this.squashVel) * 0.1;

        for (let p = 0; p < this.parts.length; p++) {
          const part = this.parts[p];
          const off = part.localOffsets;
          const vel = part.localVelocities;

          for (let i = 0; i < part.vertexCount; i++) {
            const i3 = i * 3;
            const ox = off[i3];
            const oy = off[i3 + 1];
            const oz = off[i3 + 2];

            if (
              Math.abs(ox) < 1e-5 &&
              Math.abs(oy) < 1e-5 &&
              Math.abs(oz) < 1e-5 &&
              Math.abs(vel[i3]) < 1e-4 &&
              Math.abs(vel[i3 + 1]) < 1e-4 &&
              Math.abs(vel[i3 + 2]) < 1e-4
            ) {
              continue;
            }

            vel[i3] += (-ox * stiffness - vel[i3] * damping) * h;
            vel[i3 + 1] += (-oy * stiffness - vel[i3 + 1] * damping) * h;
            vel[i3 + 2] += (-oz * stiffness - vel[i3 + 2] * damping) * h;

            off[i3] += vel[i3] * h;
            off[i3 + 1] += vel[i3 + 1] * h;
            off[i3 + 2] += vel[i3 + 2] * h;

            energy += Math.abs(off[i3]) + Math.abs(off[i3 + 1]) + Math.abs(off[i3 + 2]);
          }
        }
      }

      if (energy < 0.0025) {
        this.squash = 0;
        this.squashVel = 0;
        for (const part of this.parts) {
          part.localOffsets.fill(0);
          part.localVelocities.fill(0);
        }
        this.hasDynamicMotion = false;
        this.maxSquishDepth = 0;
      }

      this._bakeElasticPositions();
      return true;
    }

    // Mode Plastique : met à jour uniquement les maillages modifiés
    let anyUpdated = false;
    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      if (part.dirty) {
        part.geometry.attributes.position.needsUpdate = true;
        part.geometry.computeVertexNormals();
        part.dirty = false;
        anyUpdated = true;
      }
    }
    if (anyUpdated) {
      this._updateAttachments();
    }
    return anyUpdated;
  }

  reset() {
    this.squash = 0;
    this.squashPeak = 0;
    this.squashVel = 0;
    this.hasDynamicMotion = false;
    this.maxSquishDepth = 0;

    for (const part of this.parts) {
      part.geometry.attributes.position.array.set(part.restPositions);
      part.localOffsets.fill(0);
      part.localPeak.fill(0);
      part.localVelocities.fill(0);
      part.geometry.attributes.position.needsUpdate = true;
      part.geometry.computeVertexNormals();
      part.dirty = false;
    }

    this._updateAttachments();
  }
}
