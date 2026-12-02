import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const THEMES = {
  squishy: {
    top: new THREE.Color('#f7e8f6'),
    horizon: new THREE.Color('#fff4ec'),
    bottom: new THREE.Color('#fde7e2'),
    rim: new THREE.Color('#ffb8df'),
    table: new THREE.Color('#fae8e3'),
  },
  butter: {
    top: new THREE.Color('#fdf1df'),
    horizon: new THREE.Color('#fff8ed'),
    bottom: new THREE.Color('#f9e7d2'),
    rim: new THREE.Color('#ffe0a8'),
    table: new THREE.Color('#f7ead9'),
  },
  wax: {
    top: new THREE.Color('#ebe4fa'),
    horizon: new THREE.Color('#f8f1fb'),
    bottom: new THREE.Color('#ece3f7'),
    rim: new THREE.Color('#b8dbff'),
    table: new THREE.Color('#efe7f8'),
  },
};

/**
 * Génère une texture bois clair (érable / bouleau doux) procédurale sur canvas.
 */
function createLightWoodTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // Base bois érable clair chaleureux
  const baseGrad = ctx.createLinearGradient(0, 0, size, size * 0.4);
  baseGrad.addColorStop(0, '#f3dfc3');
  baseGrad.addColorStop(0.5, '#ebd1ad');
  baseGrad.addColorStop(1, '#f1dac0');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Veines organiques douces
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.045) * 9 + Math.sin(y * 0.014) * 18;
    const alpha = 0.035 + (Math.sin(y * 0.13) * 0.5 + 0.5) * 0.045;
    ctx.strokeStyle = y % 6 === 0
      ? `rgba(176, 131, 86, ${alpha.toFixed(3)})`
      : `rgba(255, 245, 232, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      const dy = Math.sin((x + wave) * 0.018) * 3.2;
      ctx.lineTo(x, y + dy);
    }
    ctx.stroke();
  }

  // Subtiles variations chaudes (grain fin)
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 18 + Math.random() * 55;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(182, 138, 92, 0.035)' : 'rgba(255, 250, 242, 0.04)';
    ctx.fillRect(x, y, w, 1.5);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.32, 0.32);
  map.anisotropy = 4;

  // Carte de rugosité subtile
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 148 + Math.floor(Math.sin(y * 0.19) * 18);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(0, y, 256, 2);
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(0.32, 0.32);

  return { map, roughnessMap };
}

/**
 * Construit la planche à découper en bois clair arrondie (surface supérieure exactement à y = 0).
 */
function createCuttingBoard() {
  const group = new THREE.Group();
  group.name = 'CuttingBoard';

  const w = 2.05; // demi-largeur corps principal
  const d = 1.52; // demi-profondeur
  const r = 0.34; // rayon des coins

  // Silhouette planche arrondie + petite poignée cosy à droite
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);

  // Début de la poignée arrondie sur le côté droit
  shape.lineTo(w, -0.44);
  shape.quadraticCurveTo(w, -0.34, w + 0.14, -0.32);
  shape.lineTo(w + 0.56, -0.28);
  shape.absarc(w + 0.56, 0, 0.28, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(w + 0.14, 0.32);
  shape.quadraticCurveTo(w, 0.34, w, 0.44);

  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  // Petit trou d'accroche dans la poignée
  const hole = new THREE.Path();
  hole.absarc(w + 0.54, 0, 0.105, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const depth = 0.13;
  const bevel = 0.045;
  const boardGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 20,
  });

  // Faire pivoter pour que la planche soit horizontale (plan XZ) et son dessus à y = 0
  boardGeo.rotateX(-Math.PI / 2);
  boardGeo.computeBoundingBox();
  const maxY = boardGeo.boundingBox.max.y;
  boardGeo.translate(-0.18, -maxY, 0);

  const { map, roughnessMap } = createLightWoodTextures();
  const boardMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    roughness: 0.62,
    metalness: 0.02,
  });

  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.receiveShadow = true;
  boardMesh.castShadow = true;
  boardMesh.name = 'CuttingBoardMesh';
  group.add(boardMesh);

  // Petit sillon décoratif très discret sur le pourtour de la planche
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd9b892,
    roughness: 0.72,
    metalness: 0.0,
  });
  const footGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.04, 14);
  const footOffsets = [
    [-1.75, -0.22, -1.12],
    [1.42, -0.22, -1.12],
    [-1.75, -0.22, 1.12],
    [1.42, -0.22, 1.12],
  ];
  for (const [fx, fy, fz] of footOffsets) {
    const foot = new THREE.Mesh(footGeo, rimMat);
    foot.position.set(fx, fy, fz);
    foot.castShadow = true;
    group.add(foot);
  }

  return { group, boardMesh };
}

/**
 * Dôme de fond dégradé pastel doux.
 */
function createPastelBackdrop() {
  const uniforms = {
    uTopColor: { value: THEMES.squishy.top.clone() },
    uHorizonColor: { value: THEMES.squishy.horizon.clone() },
    uBottomColor: { value: THEMES.squishy.bottom.clone() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.7))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.8));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(28, 24, 16), mat);
  dome.renderOrder = -1;
  return { dome, uniforms };
}

export function createStudioScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Optimisation iOS/mobile pour la passe de transmission des squishies
  renderer.transmissionResolutionScale = 0.5;

  const scene = new THREE.Scene();

  // Environnement lumineux doux procédural (reflets clearcoat pour la cire et le beurre)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.48;
  pmrem.dispose();

  // Fond dégradé pastel
  const backdrop = createPastelBackdrop();
  scene.add(backdrop.dome);

  // Caméra studio orientée vers le plan de travail
  const camera = new THREE.PerspectiveCamera(
    36,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    60
  );

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 7.8;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI / 2 - 0.14;
  controls.target.set(0, 0.42, 0.05);
  // Verrouillée par défaut en mode Interaction
  controls.enabled = false;

  const setDefaultCameraPose = () => {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isPortrait = aspect < 0.85;
    const distScale = isPortrait ? Math.min(1.42, 0.92 / Math.max(0.45, aspect)) : 1.0;
    camera.position.set(0.25 * distScale, 3.15 * distScale, 4.15 * distScale);
    controls.target.set(0, isPortrait ? 0.28 : 0.42, 0.04);
    controls.update();
  };
  setDefaultCameraPose();

  // --- Éclairage pastel cosy ---
  const hemiLight = new THREE.HemisphereLight(0xfffaf4, 0xf2dae6, 0.95);
  scene.add(hemiLight);

  // Lumière principale chaude avec ombres douces
  const keyLight = new THREE.DirectionalLight(0xfff1e2, 1.85);
  keyLight.position.set(3.4, 5.8, 3.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16;
  const s = 3.2;
  keyLight.shadow.camera.left = -s;
  keyLight.shadow.camera.right = s;
  keyLight.shadow.camera.top = s;
  keyLight.shadow.camera.bottom = -s;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3.5;
  scene.add(keyLight);

  // Rim light pastel colorée (met en relief les écrasements, sceaux et sillons)
  const rimLight = new THREE.DirectionalLight(THEMES.squishy.rim.clone(), 1.15);
  rimLight.position.set(-3.6, 2.7, -3.2);
  scene.add(rimLight);

  // Lumière d'appoint douce côté gauche
  const fillLight = new THREE.DirectionalLight(0xe5f3ff, 0.45);
  fillLight.position.set(-3.2, 2.2, 2.8);
  scene.add(fillLight);

  // --- Plan de travail miniature ---
  const tableMat = new THREE.MeshStandardMaterial({
    color: THEMES.squishy.table.clone(),
    roughness: 0.92,
    metalness: 0.0,
  });
  const tableMesh = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.2, 36), tableMat);
  tableMesh.position.set(0, -0.34, 0);
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  const { group: boardGroup, boardMesh } = createCuttingBoard();
  scene.add(boardGroup);

  // Plan invisible à y = 0 pour le raycasting de secours quand on glisse près des bords
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Transition douce des thèmes pastel
  let targetTheme = THEMES.squishy;

  function setTheme(category) {
    targetTheme = THEMES[category] || THEMES.squishy;
  }

  function update(dt) {
    const k = Math.min(1, dt * 3.5);
    backdrop.uniforms.uTopColor.value.lerp(targetTheme.top, k);
    backdrop.uniforms.uHorizonColor.value.lerp(targetTheme.horizon, k);
    backdrop.uniforms.uBottomColor.value.lerp(targetTheme.bottom, k);
    rimLight.color.lerp(targetTheme.rim, k);
    tableMat.color.lerp(targetTheme.table, k);

    controls.update();
  }

  function resize() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  }

  function setCameraFreeMode(enabled) {
    controls.enabled = enabled;
  }

  return {
    renderer,
    scene,
    camera,
    controls,
    boardGroup,
    boardMesh,
    boardPlane,
    setTheme,
    setCameraFreeMode,
    setDefaultCameraPose,
    update,
    resize,
  };
}
