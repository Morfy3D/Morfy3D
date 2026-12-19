import * as THREE from "three";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

const stage = document.getElementById("morfy-3d-viewer");
const canvas = document.getElementById("morfy-3d-canvas");
if (!stage || !canvas) throw new Error("Área do visualizador MORFY não encontrada.");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
camera.position.set(0, 1.15, 3.6);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.addEventListener("start", () => { isInteracting = true; });
controls.addEventListener("end", () => { isInteracting = false; });
controls.enablePan = false;
controls.minDistance = 1.1;
controls.maxDistance = 8;
controls.autoRotate = false;
let autoSweepEnabled = !reducedMotion;
let sweepDirection = -1;
let isInteracting = false;
let modelReadyAt = 0;
const initialPoseHoldSeconds = 1.1;
const sweepSpeed = THREE.MathUtils.degToRad(7);
// Vista 360°: sem limite de giro horizontal.
controls.autoRotateSpeed = 1.6;

scene.add(new THREE.HemisphereLight(0xc9eaff, 0x071326, 1.8));
const key = new THREE.DirectionalLight(0xffffff, 3);
key.position.set(-3, 5, 4);
scene.add(key);
const cyan = new THREE.PointLight(0x16c8ff, 18, 8);
cyan.position.set(2, 1.5, 2.5);
scene.add(cyan);
const blue = new THREE.PointLight(0x155bff, 13, 8);
blue.position.set(-2, -1, -2);
scene.add(blue);

const modelRoot = new THREE.Group();
scene.add(modelRoot);

// O visualizador carrega a malha original. Não há mais uma silhueta Y
// aproximada construída por código: a geometria e os materiais vêm do GLB.
const status = document.createElement("p");
status.className = "viewer-model-status";
status.setAttribute("role", "status");
status.style.cssText = "position:absolute;z-index:3;left:50%;top:50%;transform:translate(-50%,-50%);max-width:min(82%,420px);padding:12px 16px;border:1px solid rgba(91,190,255,.35);border-radius:12px;background:rgba(3,12,29,.82);color:#c9eaff;font:500 13px/1.5 system-ui,sans-serif;text-align:center;pointer-events:none";
stage.append(status);

// Enquadramento responsivo: a distância da câmera é calculada pelo tamanho real do palco,
// então o gatinho fica sempre no centro e inteiro, em qualquer resolução.
const fitState = { on: false, distance: 0 };
function fitDistance() {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const aspect = Math.max(0.3, stage.clientWidth / Math.max(1, stage.clientHeight));
  const byHeight = (1.075 * 1.32) / t;
  const byWidth = (0.66 * 2.0) / (t * aspect);
  return Math.max(byHeight, byWidth);
}
function refit() {
  if (!fitState.on) return;
  const next = fitDistance();
  if (fitState.distance) camera.position.sub(controls.target).multiplyScalar(next / fitState.distance).add(controls.target);
  fitState.distance = next;
  controls.update();
}

function frameModel(object) {
  object.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(object);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  // Centraliza a malha pelo centro geométrico real, não pela origem do arquivo GLB.
  object.position.sub(center);
  object.updateWorldMatrix(true, true);
  const maxDimension = Math.max(size.x, size.y, size.z) || 1;
  object.scale.setScalar(2.15 / maxDimension);
  fitState.on = true;
  const distance = fitDistance();
  // Posição inicial frontal, alinhada à referência enviada pelo usuário.
  // Pose inicial fixa: Y centralizado, levemente visto de cima, como na referência enviada.
  camera.position.set(0, distance * 0.18, distance);
  camera.near = 0.01;
  camera.far = 100;
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  fitState.distance = distance;
  controls.minDistance = 1.1;
  controls.maxDistance = 8;
  controls.update();
  modelReadyAt = animationClock.elapsedTime;
}

// Peça exibida: "Knight Cat" (makei3d, MakerWorld), reduzida para exibição.
// O visualizador "imprime" a peça camada por camada: um corte sobe pela malha,
// mostrando as linhas de camada e um brilho no ponto de deposição.
const layerUniforms = { uCut: { value: -10 }, uMinY: { value: 0 }, uMaxY: { value: 1 }, uLayers: { value: 60 } };
const layerCounter = stage.querySelector("[data-layer-counter]");
let printState = { total: 0, minY: 0, maxY: 1 };

function makePrintMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: 0x2f7bff, roughness: 0.4, metalness: 0.12, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, layerUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vLayerY;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLayerY = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLayerY;\nuniform float uCut;\nuniform float uMinY;\nuniform float uMaxY;\nuniform float uLayers;")
      .replace("void main() {", "void main() {\n  if (vLayerY > uCut) discard;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float hgt = clamp((vLayerY - uMinY) / max(uMaxY - uMinY, 0.0001), 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(0.05, 0.22, 0.85), vec3(0.45, 0.85, 1.0), hgt);
        float lineBand = fract(vLayerY * uLayers);
        diffuseColor.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.55, lineBand);
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.02, 0.06, 0.16);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float behind = uCut - vLayerY;
        totalEmissiveRadiance += vec3(0.25, 0.8, 1.0) * smoothstep(0.045, 0.0, behind) * 2.6;`);
  };
  return material;
}

async function loadOriginalModel() {
  try {
    new GLTFLoader().load("./assets/models/morfy-peca.glb", (gltf) => {
      const model = gltf.scene;
      const material = makePrintMaterial();
      model.traverse((node) => {
        if (!node.isMesh) return;
        node.material = material;
        node.geometry.computeBoundingBox();
        printState.minY = node.geometry.boundingBox.min.y;
        printState.maxY = node.geometry.boundingBox.max.y;
        printState.total = Math.round(node.geometry.boundingBox.getSize(new THREE.Vector3()).y * 100);
      });
      layerUniforms.uMinY.value = printState.minY;
      layerUniforms.uMaxY.value = printState.maxY;
      layerUniforms.uCut.value = reducedMotion ? printState.maxY + 1 : printState.minY;
      modelRoot.add(model);
      frameModel(modelRoot);
      status.remove();
      stage.classList.add("is-ready");
      layerInput.max = printState.total;
      layerInput.disabled = false;
      printStartedAt = animationClock.elapsedTime;
    }, undefined, (error) => {
      console.error("Falha ao carregar a peça 3D:", error);
      status.textContent = "Não foi possível carregar o modelo 3D.";
      stage.classList.add("is-error");
    });
  } catch (error) {
    console.error("Não foi possível carregar a peça 3D:", error);
    status.textContent = "Não foi possível carregar o modelo 3D.";
    stage.classList.add("is-error");
  }
}
let printStartedAt = 0;
let manualLayer = false;
loadOriginalModel();

// Barra de camadas (como no fatiador): depois que a peça carrega, a pessoa escolhe a camada.
const layerBar = document.createElement("div");
layerBar.className = "layer-slider";
layerBar.innerHTML = `
  <span class="layer-slider-value" data-layer-value>0</span>
  <input type="range" class="layer-slider-input" min="0" max="200" value="0" step="1" aria-label="Escolher a camada da peça" disabled>
  <span class="layer-slider-min">1</span>`;
stage.append(layerBar);
const layerInput = layerBar.querySelector("input");
const layerValue = layerBar.querySelector("[data-layer-value]");
function setLayer(layer) {
  const span = printState.maxY - printState.minY;
  layerUniforms.uCut.value = layer >= printState.total ? printState.maxY + 1 : printState.minY + span * (layer / printState.total);
  layerValue.textContent = layer;
  if (layerCounter) layerCounter.textContent = layer >= printState.total ? `PEÇA COMPLETA · ${printState.total} CAMADAS` : `CAMADA ${String(layer).padStart(3, "0")} / ${printState.total}`;
}
layerInput.addEventListener("input", () => {
  manualLayer = true;
  layerBar.classList.add("is-manual");
  setLayer(Number(layerInput.value));
});

// A peça se imprime sozinha uma única vez, quando o site abre; depois fica pronta e fixa.
// A barra de camadas permite voltar a qualquer camada e a peça gira 360° com o mouse/toque.
const PRINT_SECONDS = 9;
function updatePrint() {
  if (!printState.total || manualLayer) return;
  if (reducedMotion) { setLayer(printState.total); layerInput.value = printState.total; manualLayer = true; return; }
  const t = animationClock.elapsedTime - printStartedAt;
  const x = Math.min(Math.max(t / PRINT_SECONDS, 0), 1);
  const progress = x * x * (3 - 2 * x);
  const layer = Math.round(progress * printState.total);
  setLayer(layer);
  layerInput.value = layer;
  if (x >= 1) manualLayer = true; // terminou: fica fixa
}

// Fundo sutil de "neurônios": rede de linhas finas azuis, bem apagadas, que acende perto do ponto
// em que a peça está sendo impressa e se desloca (paralaxe) quando a pessoa gira o objeto.
const hero = stage.closest(".hero-slicer");
const neuralCanvas = document.createElement("canvas");
neuralCanvas.className = "viewer-neural";
neuralCanvas.setAttribute("aria-hidden", "true");
(hero?.querySelector(".hero-3d-backdrop") || stage).after(neuralCanvas);
const nctx = neuralCanvas.getContext("2d");
const neuralNodes = Array.from({ length: 70 }, (_, i) => ({
  x: Math.random(), y: Math.random(), depth: 0.35 + Math.random() * 0.65,
  vx: (Math.random() - 0.5) * 0.004, vy: (Math.random() - 0.5) * 0.004, phase: Math.random() * 6.28, id: i
}));
const sparks = Array.from({ length: 5 }, () => ({ a: 0, b: 0, t: 1 }));
let neuralW = 0, neuralH = 0, lastAzimuth = 0, parallax = 0, neuralEdges = [];
function sizeNeural() {
  if (!hero) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  neuralW = hero.clientWidth; neuralH = hero.clientHeight;
  neuralCanvas.width = neuralW * dpr; neuralCanvas.height = neuralH * dpr;
  nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function cutScreenY() {
  if (!printState.total) return neuralH * 0.5;
  const local = new THREE.Vector3(0, Math.min(layerUniforms.uCut.value, printState.maxY), 0);
  modelRoot.localToWorld(local);
  local.project(camera);
  const cr = canvas.getBoundingClientRect(), hr = hero.getBoundingClientRect();
  return cr.top - hr.top + (1 - local.y) * 0.5 * cr.height;
}
function drawNeural(delta) {
  if (!hero || !nctx) return;
  if (hero.clientWidth !== neuralW || hero.clientHeight !== neuralH) sizeNeural();
  const az = controls.getAzimuthalAngle();
  let da = az - lastAzimuth; lastAzimuth = az;
  if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
  parallax += da; // gira junto com o objeto
  const cutY = cutScreenY();
  const now = animationClock.elapsedTime;
  nctx.clearRect(0, 0, neuralW, neuralH);
  const pts = neuralNodes.map((n) => {
    if (!reducedMotion) { n.x += n.vx * delta; n.y += n.vy * delta; }
    if (n.x < -0.1) n.x = 1.1; else if (n.x > 1.1) n.x = -0.1;
    if (n.y < -0.1) n.y = 1.1; else if (n.y > 1.1) n.y = -0.1;
    const shift = parallax * n.depth * 90;
    const px = ((((n.x * neuralW + shift) % (neuralW * 1.2)) + neuralW * 1.2) % (neuralW * 1.2)) - neuralW * 0.1;
    const py = n.y * neuralH;
    const glow = Math.exp(-(((py - cutY) / (neuralH * 0.14)) ** 2));
    return { px, py, glow, depth: n.depth, pulse: 0.5 + 0.5 * Math.sin(now * 1.3 + n.phase) };
  });
  const maxD = Math.max(120, neuralW * 0.11);
  neuralEdges = [];
  nctx.lineWidth = 1;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const dx = pts[i].px - pts[j].px, dy = pts[i].py - pts[j].py, d = Math.hypot(dx, dy);
    if (d > maxD) continue;
    const g = (pts[i].glow + pts[j].glow) / 2, k = 1 - d / maxD;
    const alpha = k * 0.11 * Math.min(pts[i].depth, pts[j].depth) + k * 0.42 * g;
    nctx.strokeStyle = `rgba(70,170,255,${alpha.toFixed(3)})`;
    nctx.beginPath(); nctx.moveTo(pts[i].px, pts[i].py); nctx.lineTo(pts[j].px, pts[j].py); nctx.stroke();
    if (neuralEdges.length < 400) neuralEdges.push([i, j]);
  }
  for (const p of pts) {
    nctx.fillStyle = `rgba(120,205,255,${(0.14 + 0.12 * p.pulse * p.depth + 0.6 * p.glow).toFixed(3)})`;
    nctx.beginPath(); nctx.arc(p.px, p.py, 1.1 + p.depth * 0.9 + p.glow * 1.6, 0, 6.283); nctx.fill();
  }
  if (!reducedMotion && neuralEdges.length) for (const sp of sparks) {
    if (sp.t >= 1) {
      const near = neuralEdges.filter(([a, b]) => pts[a].glow + pts[b].glow > 0.5);
      const pool = near.length && Math.random() < 0.7 ? near : neuralEdges;
      [sp.a, sp.b] = pool[Math.floor(Math.random() * pool.length)]; sp.t = -Math.random() * 0.6;
    }
    sp.t += delta * 1.4;
    if (sp.t < 0 || sp.t > 1 || !pts[sp.a] || !pts[sp.b]) continue;
    const x = pts[sp.a].px + (pts[sp.b].px - pts[sp.a].px) * sp.t, y = pts[sp.a].py + (pts[sp.b].py - pts[sp.a].py) * sp.t;
    const gl = nctx.createRadialGradient(x, y, 0, x, y, 7);
    gl.addColorStop(0, "rgba(190,235,255,.75)"); gl.addColorStop(1, "rgba(60,160,255,0)");
    nctx.fillStyle = gl; nctx.beginPath(); nctx.arc(x, y, 7, 0, 6.283); nctx.fill();
  }
}
sizeNeural();

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  // Reduz o custo de renderização em celulares sem prejudicar telas maiores.
  const pixelRatioLimit = width <= 800 ? 1.35 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  refit();
}
// O zoom pela roda do mouse só vale quando o ponteiro está em cima do gatinho.
// Fora dele a roda rola a página normalmente.
const zoomRay = new THREE.Raycaster();
const zoomPointer = new THREE.Vector2();
stage.addEventListener("wheel", (event) => {
  const rect = canvas.getBoundingClientRect();
  zoomPointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  zoomRay.setFromCamera(zoomPointer, camera);
  controls.enableZoom = modelRoot.children.length > 0 && zoomRay.intersectObject(modelRoot, true).length > 0;
}, { capture: true, passive: true });

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(stage);
resize();

stage.querySelectorAll("[data-viewer-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.viewerAction;
    if (action === "rotate") {
      autoSweepEnabled = !autoSweepEnabled;
      button.setAttribute("aria-pressed", String(autoSweepEnabled));
    } else if (action === "zoom-in") {
      camera.position.multiplyScalar(0.82);
      controls.update();
    } else if (action === "zoom-out") {
      camera.position.multiplyScalar(1.22);
      controls.update();
    } else if (action === "reset" && modelRoot.children.length) {
      frameModel(modelRoot);
      autoSweepEnabled = !reducedMotion;
      sweepDirection = -1;
      stage.querySelector('[data-viewer-action="rotate"]')?.setAttribute("aria-pressed", String(autoSweepEnabled));
    }
  });
});

let animationFrame = 0;
const animationClock = new THREE.Clock();
function animate() {
  animationFrame = requestAnimationFrame(animate);
  const delta = Math.min(animationClock.getDelta(), 0.05);

  controls.autoRotate = false;

  updatePrint();
  controls.update();
  drawNeural(delta);
  renderer.render(scene, camera);
}
animate();

window.addEventListener("pagehide", () => {
  cancelAnimationFrame(animationFrame);
  resizeObserver.disconnect();
  controls.dispose();
  renderer.dispose();
  modelRoot.traverse((node) => {
    if (!node.isMesh) return;
    node.geometry?.dispose();
    for (const material of (Array.isArray(node.material) ? node.material : [node.material])) material?.dispose();
  });
}, { once: true });
