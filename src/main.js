import * as THREE from 'three';
import { createStudioScene } from './scene.js';
import {
  OBJECT_CATALOG,
  createStudioObject,
  createStampToolMesh,
  createKnifeToolMesh,
  createFingerCursorMesh,
} from './objects.js';
import { MeshDeformer, ShavingSystem, WaxShellSystem } from './deform.js';
import { AsmrAudioEngine } from './audio.js';

// --- État principal du studio ---
const state = {
  category: 'squishy',
  objectId: 'squishy-cloud',
  tool: 'finger', // 'finger' | 'stamp' | 'knife'
  stampMotif: 'star', // 'star' | 'heart'
  cameraFree: false,
  hasInteracted: false,
};

// --- Initialisation Scène & Audio ---
const canvas = document.getElementById('studio-canvas');
const studio = createStudioScene(canvas);
const audio = new AsmrAudioEngine();
const shavings = new ShavingSystem(studio.scene, 34);

// Outils 3D visibles pendant l'interaction
const stampToolMesh = createStampToolMesh();
const knifeToolMesh = createKnifeToolMesh();
const fingerCursorMesh = createFingerCursorMesh();
studio.scene.add(stampToolMesh, knifeToolMesh, fingerCursorMesh);

// Objet actif, déformateur & système de coque de cire
let currentObj = null;
let deformer = null;
let waxShell = null;

// Animation de rebond à l'apparition / trempage
let spawnAnim = {
  active: false,
  t: 0,
  duration: 0.52,
  dropHeight: 0.55,
  bounceAmp: 0.14,
};

// État d'interaction tactile
const pointer = {
  activeId: null,
  isDown: false,
  ndc: new THREE.Vector2(),
  prevNdc: new THREE.Vector2(),
  speed: 0,
  hitPoint: new THREE.Vector3(),
  hitNormal: new THREE.Vector3(0, 1, 0),
  hasHit: false,
  prevKnifeLocal: new THREE.Vector3(),
  hasPrevKnife: false,
  knifeSliceAccum: 0,
  knifePlaneY: 0.45,
  knifeYaw: 0,
  // État presse / sceau
  stampActive: false,
  stampCenter: new THREE.Vector3(),
  stampY: 1.4,
  stampTouchedSurface: false,
  stampReturning: false,
};

const raycaster = new THREE.Raycaster();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _slicePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// --- Références UI ---
const ui = {
  brandDot: document.getElementById('brand-dot'),
  activeLabel: document.getElementById('active-object-label'),
  gestureHint: document.getElementById('gesture-hint'),
  stampMotifBar: document.getElementById('stamp-motif-bar'),
  variantStrip: document.getElementById('variant-strip'),
  categoryGroup: document.getElementById('category-group'),
  toolGroup: document.getElementById('tool-group'),
  btnDipWax: document.getElementById('btn-dip-wax'),
  waxLayerCount: document.getElementById('wax-layer-count'),
  btnFrostWax: document.getElementById('btn-frost-wax'),
  frostWaxLabel: document.getElementById('frost-wax-label'),
  btnModeToggle: document.getElementById('btn-mode-toggle'),
  iconModeTouch: document.getElementById('icon-mode-touch'),
  iconModeCamera: document.getElementById('icon-mode-camera'),
  modeToggleLabel: document.getElementById('mode-toggle-label'),
  btnReset: document.getElementById('btn-reset'),
  btnAudio: document.getElementById('btn-audio'),
  iconAudioOn: document.getElementById('icon-audio-on'),
  iconAudioOff: document.getElementById('icon-audio-off'),
};

let hintTimeout = null;
function showHint(text, autoHideMs = 0) {
  if (!ui.gestureHint) return;
  ui.gestureHint.textContent = text;
  ui.gestureHint.classList.remove('is-hidden');
  clearTimeout(hintTimeout);
  if (autoHideMs > 0) {
    hintTimeout = setTimeout(() => {
      ui.gestureHint.classList.add('is-hidden');
    }, autoHideMs);
  }
}

function hideHint() {
  if (!ui.gestureHint) return;
  clearTimeout(hintTimeout);
  ui.gestureHint.classList.add('is-hidden');
}

function triggerBounceAnim(dropHeight = 0.55, bounceAmp = 0.14, duration = 0.52) {
  spawnAnim.active = true;
  spawnAnim.t = 0;
  spawnAnim.dropHeight = dropHeight;
  spawnAnim.bounceAmp = bounceAmp;
  spawnAnim.duration = duration;
}

function disposeObject(obj) {
  if (waxShell) {
    waxShell.dispose();
    waxShell = null;
  }
  if (!obj) return;
  studio.scene.remove(obj.root);
  obj.root.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    }
  });
}

/**
 * Fait apparaître un nouvel objet intact avec animation de rebond kawaii.
 */
function loadStudioObject(objectId, playSound = true) {
  disposeObject(currentObj);
  shavings.clear();

  const built = createStudioObject(objectId);
  currentObj = built;
  state.objectId = built.meta.id;
  state.category = built.meta.category;

  studio.scene.add(built.root);
  deformer = new MeshDeformer(built.mesh, built.meta.mode, built.attachments);
  waxShell = new WaxShellSystem(studio.scene, built.root, deformer, built.meta.waxDipColor);

  shavings.setStyle(built.meta.shavingColor, built.meta.materialKind === 'wax');
  studio.setTheme(built.meta.category);

  triggerBounceAnim(0.55, 0.14, 0.52);
  built.root.position.y = 0.55;
  built.root.scale.set(0.84, 1.18, 0.84);

  pointer.isDown = false;
  pointer.activeId = null;
  pointer.stampActive = false;
  pointer.stampReturning = false;
  stampToolMesh.visible = false;
  knifeToolMesh.visible = false;
  fingerCursorMesh.visible = false;

  if (playSound) {
    audio.triggerResetPop();
  }

  syncUI();
}

function resetCurrentObject() {
  if (!deformer || !currentObj) return;
  shavings.clear();
  deformer.reset();
  if (waxShell) waxShell.reset();

  triggerBounceAnim(0.45, 0.13, 0.48);
  currentObj.root.position.y = 0.45;
  currentObj.root.scale.set(0.86, 1.16, 0.86);

  ui.btnReset.classList.remove('is-popping');
  void ui.btnReset.offsetWidth;
  ui.btnReset.classList.add('is-popping');

  audio.triggerResetPop();
  syncUI();
}

// --- Synchronisation de l'interface tactile ---

function renderVariantStrip() {
  const variants = OBJECT_CATALOG.filter((item) => item.category === state.category);
  ui.variantStrip.innerHTML = '';

  for (const item of variants) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `variant-chip${item.id === state.objectId ? ' active' : ''}`;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(item.id === state.objectId));
    btn.dataset.objectId = item.id;

    const dot = document.createElement('span');
    dot.className = 'variant-dot';
    dot.style.backgroundColor = item.swatch;

    const label = document.createElement('span');
    label.textContent = item.shortName;

    btn.append(dot, label);
    btn.addEventListener('click', () => {
      audio.unlock();
      if (item.id === state.objectId) {
        resetCurrentObject();
      } else {
        loadStudioObject(item.id, true);
      }
    });

    ui.variantStrip.appendChild(btn);
  }
}

function syncWaxUI() {
  const layers = waxShell ? waxShell.layers : 0;
  const maxLayers = waxShell ? waxShell.maxLayers : 5;
  const hasShell = waxShell ? waxShell.hasIntactShell() : false;
  const frosted = waxShell ? waxShell.frosted : false;

  ui.waxLayerCount.textContent = `${layers}/${maxLayers}`;
  ui.btnDipWax.classList.toggle('has-layers', layers > 0);
  if (currentObj?.meta.waxDipColor && layers > 0) {
    ui.waxLayerCount.style.backgroundColor = currentObj.meta.waxDipColor;
  } else {
    ui.waxLayerCount.style.backgroundColor = '';
  }

  ui.btnFrostWax.disabled = !hasShell;
  ui.btnFrostWax.setAttribute('aria-pressed', String(hasShell && frosted));
  ui.frostWaxLabel.textContent = hasShell && frosted ? 'Givré' : 'Givrer';
}

function syncUI() {
  const meta = currentObj?.meta || OBJECT_CATALOG[0];

  ui.brandDot.style.backgroundColor = meta.swatch;
  ui.activeLabel.textContent = meta.subtitle;

  for (const btn of ui.categoryGroup.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.category === state.category;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  for (const btn of ui.toolGroup.querySelectorAll('.tool-btn')) {
    const active = btn.dataset.tool === state.tool;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }

  const showMotif = state.tool === 'stamp' && !state.cameraFree;
  ui.stampMotifBar.classList.toggle('hidden', !showMotif);
  for (const btn of ui.stampMotifBar.querySelectorAll('.motif-pill')) {
    const active = btn.dataset.motif === state.stampMotif;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  ui.btnModeToggle.setAttribute('aria-pressed', String(state.cameraFree));
  ui.iconModeTouch.classList.toggle('hidden', state.cameraFree);
  ui.iconModeCamera.classList.toggle('hidden', !state.cameraFree);
  ui.modeToggleLabel.textContent = state.cameraFree ? 'Caméra' : 'Modeler';
  canvas.classList.toggle('mode-interact', !state.cameraFree);

  const muted = audio.isMuted();
  ui.btnAudio.setAttribute('aria-pressed', String(!muted));
  ui.iconAudioOn.classList.toggle('hidden', muted);
  ui.iconAudioOff.classList.toggle('hidden', !muted);

  syncWaxUI();
  renderVariantStrip();
}

// --- Branchement des contrôles UI ---

ui.categoryGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  audio.unlock();
  const cat = btn.dataset.category;
  if (cat === state.category) return;

  const firstVariant = OBJECT_CATALOG.find((item) => item.category === cat);
  if (firstVariant) {
    loadStudioObject(firstVariant.id, true);
  }
});

ui.toolGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.tool-btn');
  if (!btn) return;
  audio.unlock();
  const nextTool = btn.dataset.tool;
  if (!nextTool) return;

  state.tool = nextTool;
  if (state.cameraFree) {
    state.cameraFree = false;
    studio.setCameraFreeMode(false);
  }

  audio.triggerUiTap(nextTool === 'stamp' ? 0.92 : nextTool === 'knife' ? 1.12 : 1.0);
  syncUI();

  if (nextTool === 'stamp') {
    showHint('Maintenez appuyé pour presser le sceau', 2400);
  } else if (nextTool === 'knife') {
    showHint('Glissez pour trancher et faire des copeaux', 2400);
  }
});

ui.stampMotifBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.motif-pill');
  if (!btn) return;
  audio.unlock();
  state.stampMotif = btn.dataset.motif;
  audio.triggerUiTap(state.stampMotif === 'star' ? 1.18 : 1.05);
  syncUI();
});

// Bouton "Tremper Cire" (1 à 5 couches)
ui.btnDipWax.addEventListener('click', () => {
  audio.unlock();
  if (!waxShell) return;

  const { layers, changed } = waxShell.dipLayer();
  if (changed) {
    audio.triggerWaxDip(layers);
    triggerBounceAnim(0.14, 0.075, 0.34);
    if (layers === 1) {
      showHint('Cire tiède (1/5) • Touchez ou cliquez sur Givrer !', 2600);
    } else if (layers === 5) {
      showHint('Coque épaisse (5/5) • Givrez-la pour un gros craquage !', 2600);
    }
  } else {
    audio.triggerUiTap(0.85);
    showHint('Maximum 5 couches atteint • Cliquez sur Givrer !', 2000);
  }
  syncWaxUI();
});

// Bouton "Givrer (Rendre cassant)"
ui.btnFrostWax.addEventListener('click', () => {
  audio.unlock();
  if (!waxShell || !waxShell.hasIntactShell()) return;

  const isNowFrosted = waxShell.toggleFrost();
  if (isNowFrosted) {
    audio.triggerFrostChill();
    showHint('Coque givrée ! Appuyez pour faire craquer la cire', 2600);
  } else {
    audio.triggerUiTap(0.95);
    showHint('Cire réchauffée • Elle redevient molle', 1900);
  }
  syncWaxUI();
});

ui.btnModeToggle.addEventListener('click', () => {
  audio.unlock();
  state.cameraFree = !state.cameraFree;
  studio.setCameraFreeMode(state.cameraFree);

  if (state.cameraFree) {
    endPointerInteraction();
    showHint('Mode caméra libre : tournez autour de votre création', 2400);
  } else {
    hideHint();
  }

  audio.triggerUiTap(state.cameraFree ? 0.88 : 1.14);
  syncUI();
});

ui.btnReset.addEventListener('click', () => {
  audio.unlock();
  resetCurrentObject();
});

ui.btnAudio.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  if (!audio.isMuted()) {
    audio.triggerUiTap(1.1);
  }
  syncUI();
});

// --- Raycasting & Interactions tactiles ---

function updatePointerNdc(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointer.prevNdc.copy(pointer.ndc);
  pointer.ndc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
}

function raycastActiveObject() {
  if (!currentObj) return null;
  raycaster.setFromCamera(pointer.ndc, studio.camera);
  const targets = waxShell && waxShell.hasIntactShell()
    ? [waxShell.shellMesh, currentObj.mesh]
    : [currentObj.mesh];
  const hits = raycaster.intersectObjects(targets, false);
  return hits.length > 0 ? hits[0] : null;
}

function raycastHorizontalPlane(yHeight, outVec) {
  raycaster.setFromCamera(pointer.ndc, studio.camera);
  _slicePlane.constant = -yHeight;
  return raycaster.ray.intersectPlane(_slicePlane, outVec);
}

function getWorldHitNormal(hit, outNormal) {
  if (hit.face && hit.object) {
    outNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
  } else {
    outNormal.set(0, 1, 0);
  }
  return outNormal;
}

function endPointerInteraction() {
  if (pointer.isDown && deformer?.isElasticLike() && deformer.maxSquishDepth > 0.22) {
    audio.triggerSquishRelease(deformer.maxSquishDepth, currentObj?.meta.mode === 'taba');
  }

  pointer.isDown = false;
  pointer.activeId = null;
  pointer.hasHit = false;
  pointer.hasPrevKnife = false;
  pointer.speed = 0;

  if (waxShell) {
    waxShell.resetStress();
  }

  if (pointer.stampActive) {
    pointer.stampActive = false;
    pointer.stampReturning = true;
  }

  fingerCursorMesh.visible = false;
  knifeToolMesh.visible = false;
  canvas.classList.remove('is-dragging');
  audio.silenceContinuous();
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();

  if (state.cameraFree) return;
  if (pointer.activeId !== null) return;

  if (!state.hasInteracted) {
    state.hasInteracted = true;
    hideHint();
  }

  pointer.activeId = e.pointerId;
  pointer.isDown = true;
  pointer.knifeSliceAccum = 0;
  pointer.hasPrevKnife = false;

  updatePointerNdc(e.clientX, e.clientY);
  pointer.prevNdc.copy(pointer.ndc);
  pointer.speed = 0;

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {
    // Ignorer si indisponible
  }

  canvas.classList.add('is-dragging');

  const hit = raycastActiveObject();

  if (state.tool === 'stamp') {
    let targetPt = null;
    if (hit) {
      targetPt = hit.point.clone();
    } else if (raycastHorizontalPlane(0.25, _vecA) && _vecA.length() < 1.55) {
      targetPt = _vecA.clone();
    }

    if (targetPt && deformer) {
      pointer.stampActive = true;
      pointer.stampReturning = false;
      pointer.stampTouchedSurface = false;
      pointer.stampCenter.set(
        THREE.MathUtils.clamp(targetPt.x, -1.2, 1.2),
        0,
        THREE.MathUtils.clamp(targetPt.z, -0.95, 0.95)
      );
      pointer.stampY = deformer.restMaxY + 0.56;
      stampToolMesh.visible = true;
      stampToolMesh.position.set(pointer.stampCenter.x, pointer.stampY, pointer.stampCenter.z);
    }
    return;
  }

  if (hit) {
    pointer.hasHit = true;
    pointer.hitPoint.copy(hit.point);
    getWorldHitNormal(hit, pointer.hitNormal);

    if (state.tool === 'knife') {
      pointer.knifePlaneY = Math.max(0.22, hit.point.y);
      currentObj.mesh.worldToLocal(_vecA.copy(hit.point));
      pointer.prevKnifeLocal.copy(_vecA);
      pointer.hasPrevKnife = true;
      knifeToolMesh.visible = true;
      knifeToolMesh.position.copy(hit.point);
    } else if (state.tool === 'finger') {
      fingerCursorMesh.visible = true;
      fingerCursorMesh.position.copy(hit.point).addScaledVector(pointer.hitNormal, 0.02);
      _quat.setFromUnitVectors(_zAxis, pointer.hitNormal);
      fingerCursorMesh.quaternion.copy(_quat);
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (state.cameraFree || !pointer.isDown || e.pointerId !== pointer.activeId) return;

  updatePointerNdc(e.clientX, e.clientY);
  const ndcDelta = pointer.ndc.distanceTo(pointer.prevNdc);
  pointer.speed = THREE.MathUtils.lerp(pointer.speed, Math.min(1, ndcDelta * 26), 0.45);

  if (state.tool === 'stamp') {
    if (pointer.stampActive && !pointer.stampTouchedSurface) {
      const hit = raycastActiveObject();
      if (hit) {
        pointer.stampCenter.x = THREE.MathUtils.lerp(pointer.stampCenter.x, hit.point.x, 0.35);
        pointer.stampCenter.z = THREE.MathUtils.lerp(pointer.stampCenter.z, hit.point.z, 0.35);
      }
    }
    return;
  }

  const hit = raycastActiveObject();

  if (state.tool === 'knife') {
    let worldPt = null;
    if (hit) {
      worldPt = hit.point;
      pointer.knifePlaneY = THREE.MathUtils.lerp(pointer.knifePlaneY, Math.max(0.2, hit.point.y), 0.25);
    } else if (pointer.hasPrevKnife && raycastHorizontalPlane(pointer.knifePlaneY, _vecB)) {
      if (_vecB.length() < 1.9) {
        worldPt = _vecB;
      }
    }

    if (worldPt && currentObj && deformer) {
      const currLocal = currentObj.mesh.worldToLocal(_vecC.copy(worldPt));
      if (!pointer.hasPrevKnife) {
        pointer.prevKnifeLocal.copy(currLocal);
        pointer.hasPrevKnife = true;
      } else {
        const moveDist = currLocal.distanceTo(pointer.prevKnifeLocal);
        if (moveDist > 0.012) {
          // Si la coque est givrée, la lame fait éclater les écailles sur son passage
          if (waxShell && waxShell.hasIntactShell() && waxShell.frosted) {
            const crackRes = waxShell.interactFrostedShell(currLocal, 0.34, 0.04, true);
            if (crackRes.crackedCount > 0) {
              audio.triggerWaxCrack(crackRes.crackedCount, waxShell.layers);
              syncWaxUI();
            }
          }

          const carved = deformer.applyKnifeSlice(pointer.prevKnifeLocal, currLocal, 0.19, 0.28);

          const dirX = currLocal.x - pointer.prevKnifeLocal.x;
          const dirZ = currLocal.z - pointer.prevKnifeLocal.z;
          if (Math.hypot(dirX, dirZ) > 0.008) {
            const targetYaw = Math.atan2(-dirZ, dirX);
            const diff = Math.atan2(Math.sin(targetYaw - pointer.knifeYaw), Math.cos(targetYaw - pointer.knifeYaw));
            pointer.knifeYaw += diff * 0.32;
          }

          knifeToolMesh.visible = true;
          knifeToolMesh.position.lerp(worldPt, 0.65);
          knifeToolMesh.rotation.y = pointer.knifeYaw;

          if (currentObj.meta.mode === 'plastic' && carved > 0.04) {
            pointer.knifeSliceAccum += moveDist;
            if (pointer.knifeSliceAccum >= 0.15) {
              pointer.knifeSliceAccum = 0;
              _vecA.set(dirX, 0, dirZ).normalize();
              shavings.spawn(worldPt, _vecA);
              audio.triggerShavingPop();
            }
          }

          const sliceIntensity = Math.min(1, moveDist * 9 + carved * 0.5);
          if (deformer.isElasticLike()) {
            audio.updateSquish(sliceIntensity, carved, currentObj.meta.mode === 'taba');
          } else if (currentObj.meta.materialKind === 'wax') {
            audio.updateWaxPress(0.35, sliceIntensity);
          } else {
            audio.updateButterSlice(sliceIntensity, true);
          }

          pointer.prevKnifeLocal.copy(currLocal);
        }
      }
    }
    return;
  }

  // Outil Doigt
  if (hit) {
    pointer.hasHit = true;
    pointer.hitPoint.copy(hit.point);
    getWorldHitNormal(hit, pointer.hitNormal);

    fingerCursorMesh.visible = true;
    fingerCursorMesh.position.copy(hit.point).addScaledVector(pointer.hitNormal, 0.02);
    _quat.setFromUnitVectors(_zAxis, pointer.hitNormal);
    fingerCursorMesh.quaternion.copy(_quat);
  } else {
    pointer.hasHit = false;
    fingerCursorMesh.visible = false;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (e.pointerId === pointer.activeId) {
    endPointerInteraction();
  }
});

canvas.addEventListener('pointercancel', (e) => {
  if (e.pointerId === pointer.activeId) {
    endPointerInteraction();
  }
});

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!state.cameraFree) {
      e.preventDefault();
    }
  },
  { passive: false }
);

window.addEventListener('resize', () => {
  studio.resize();
});

/**
 * Applique la pression du doigt sur le cœur mou (Slow-Rise, Taba ou Plastique).
 */
function applyCoreFingerPress(localPt, localNorm, dt, strengthScale = 1.0) {
  const mode = currentObj.meta.mode;
  const hasWarmWax = waxShell && waxShell.hasIntactShell() && !waxShell.frosted;

  if (mode === 'slow-rise' || mode === 'taba') {
    const isTaba = mode === 'taba';
    const depth = deformer.applySquish(localPt, localNorm, 0.56, 0.36 * strengthScale, dt);
    if (hasWarmWax) {
      audio.updateWaxPress(0.22 + depth * 0.35, pointer.speed);
    }
    audio.updateSquish(Math.max(0.16, pointer.speed), depth, isTaba);
  } else {
    const energy = deformer.applyPlasticPress(localPt, localNorm, 0.44, 0.28 * strengthScale, dt);
    if (currentObj.meta.materialKind === 'wax' || hasWarmWax) {
      audio.updateWaxPress(0.32 + energy * 0.5, pointer.speed);
    } else {
      audio.updateButterSlice(Math.max(0.18, pointer.speed + energy * 0.4), false);
    }
  }
}

// --- Boucle principale 60 FPS ---
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // 1. Animation de rebond (nouvel objet / trempage)
  if (spawnAnim.active && currentObj) {
    spawnAnim.t += dt;
    const p = Math.min(1, spawnAnim.t / spawnAnim.duration);
    const drop = Math.pow(1 - Math.min(1, p * 2.2), 2) * spawnAnim.dropHeight;
    const bounce = Math.sin(p * Math.PI * 3.0) * Math.exp(-p * 5.2) * spawnAnim.bounceAmp;
    currentObj.root.position.y = drop;
    currentObj.root.scale.set(1 + bounce, 1 - bounce * 1.15, 1 + bounce);

    if (p >= 1) {
      spawnAnim.active = false;
      currentObj.root.position.y = 0;
      currentObj.root.scale.set(1, 1, 1);
    }
  }

  // 2. Application continue des outils pendant l'appui
  let isHoldingCore = false;

  if (currentObj && deformer && !state.cameraFree) {
    if (pointer.isDown && state.tool === 'finger' && pointer.hasHit) {
      const localPt = currentObj.mesh.worldToLocal(_vecA.copy(pointer.hitPoint));
      const localNorm = _vecB.copy(pointer.hitNormal).normalize();

      // Vérifie si une coque de cire GIVRÉE recouvre cette zone
      if (waxShell && waxShell.hasIntactShell() && waxShell.frosted) {
        const crackRes = waxShell.interactFrostedShell(localPt, 0.46, dt, false);

        if (crackRes.resisting) {
          // Fraction de seconde de résistance craquante avant rupture
          audio.triggerFrostStress();
          applyCoreFingerPress(localPt, localNorm, dt, 0.12);
          isHoldingCore = true;
        } else if (crackRes.crackedCount > 0) {
          // CRAC ! Les écailles givrées éclatent et révèlent le cœur mou
          audio.triggerWaxCrack(crackRes.crackedCount, waxShell.layers);
          applyCoreFingerPress(localPt, localNorm, dt, 1.0);
          isHoldingCore = true;
          syncWaxUI();
        } else {
          // Zone déjà fissurée -> pression directe sur le squishy / beurre dessous
          applyCoreFingerPress(localPt, localNorm, dt, 1.0);
          isHoldingCore = true;
        }
      } else {
        // Pas de cire OU cire tiède (s'enfonce mollement avec l'objet sans casser)
        applyCoreFingerPress(localPt, localNorm, dt, 1.0);
        isHoldingCore = true;
      }

      pointer.speed *= 0.88;
    }

    // Descente verticale de la presse / sceau
    if (state.tool === 'stamp') {
      if (pointer.stampActive) {
        const isElastic = deformer.isElasticLike();
        const minY = isElastic ? 0.24 : 0.17;
        const descentSpeed = pointer.stampY > deformer.restMaxY ? 2.6 : 0.72;
        pointer.stampY = Math.max(minY, pointer.stampY - descentSpeed * dt);

        stampToolMesh.visible = true;
        stampToolMesh.position.set(pointer.stampCenter.x, pointer.stampY, pointer.stampCenter.z);

        if (!pointer.stampTouchedSurface && pointer.stampY <= deformer.restMaxY + 0.04) {
          pointer.stampTouchedSurface = true;
          audio.triggerStampContact(currentObj.meta.materialKind === 'wax' || waxShell?.hasIntactShell());
        }

        const localCenter = currentObj.mesh.worldToLocal(_vecA.copy(pointer.stampCenter));
        localCenter.y = Math.max(0.2, pointer.stampY);

        // Si la coque est givrée, le sceau la fait éclater en grand !
        let stampBlocked = false;
        if (pointer.stampTouchedSurface && waxShell && waxShell.hasIntactShell() && waxShell.frosted) {
          const crackRes = waxShell.interactFrostedShell(localCenter, 0.72, dt, false);
          if (crackRes.resisting) {
            audio.triggerFrostStress();
            stampBlocked = true;
          } else if (crackRes.crackedCount > 0) {
            audio.triggerWaxCrack(crackRes.crackedCount + 1, waxShell.layers);
            syncWaxUI();
          }
        }

        if (!stampBlocked) {
          const pressure = deformer.applyStampPress(
            localCenter,
            pointer.stampY,
            0.66,
            state.stampMotif,
            dt
          );
          isHoldingCore = true;

          if (pointer.stampTouchedSurface) {
            const isStillDescending = pointer.stampY > minY + 0.005;
            if (isElastic) {
              audio.updateSquish(
                isStillDescending ? 0.45 : 0.06,
                pressure,
                currentObj.meta.mode === 'taba'
              );
            } else if (currentObj.meta.materialKind === 'wax') {
              audio.updateWaxPress(isStillDescending ? 0.65 : 0.06, isStillDescending ? 0.35 : 0);
            } else {
              audio.updateButterSlice(isStillDescending ? 0.42 : 0.04, false);
            }
          }
        }
      } else if (pointer.stampReturning) {
        const targetTop = deformer.restMaxY + 0.75;
        pointer.stampY += (targetTop - pointer.stampY) * Math.min(1, dt * 11);
        stampToolMesh.position.set(pointer.stampCenter.x, pointer.stampY, pointer.stampCenter.z);
        if (targetTop - pointer.stampY < 0.04) {
          pointer.stampReturning = false;
          stampToolMesh.visible = false;
        }
      }
    }

    if (pointer.isDown && state.tool === 'knife') {
      isHoldingCore = true;
      pointer.speed *= 0.82;
      if (pointer.speed < 0.03) {
        audio.silenceContinuous();
      }
    }

    // 3. Mise à jour du maillage (Slow-Rise 5-7s / Taba Jiggle / Plastique) + synchronisation coque
    const coreMoved = deformer.update(dt, isHoldingCore);
    if (waxShell) {
      waxShell.update(dt, coreMoved);
    }
  }

  // 4. Physique des copeaux de coupe
  shavings.update(dt);

  // 5. Scène et rendu
  studio.update(dt);
  studio.renderer.render(studio.scene, studio.camera);
}

// --- Démarrage ---
loadStudioObject(state.objectId, false);
requestAnimationFrame(animate);
