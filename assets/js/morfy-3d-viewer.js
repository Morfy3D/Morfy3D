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
// No celular a peça só se anima: o toque rola a página em vez de girar o objeto.
if (window.matchMedia("(max-width: 560px)").matches) {
  controls.enableRotate = false;
  controls.enableZoom = false;
  canvas.style.touchAction = "pan-y";
}
let autoSweepEnabled = !reducedMotion;
let sweepDirection = -1;
let isInteracting = false;
let modelReadyAt = 0;
const initialPoseHoldSeconds = 1.1;
const sweepSpeed = THREE.MathUtils.degToRad(7);
// Limita o giro horizontal a um arco total de 160 graus (80° para cada lado).
// Mantém o lado esquerdo com o alcance atual e encurta o giro para a direita.
controls.minAzimuthAngle = THREE.MathUtils.degToRad(-80);
controls.maxAzimuthAngle = THREE.MathUtils.degToRad(5);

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
  const distance = 2.15 * 2.45;
  // Posição inicial frontal, alinhada à referência enviada pelo usuário.
  // Pose inicial fixa: Y centralizado, levemente visto de cima, como na referência enviada.
  camera.position.set(0, distance * 0.18, distance);
  camera.near = 0.01;
  camera.far = 100;
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.minAzimuthAngle = THREE.MathUtils.degToRad(-80);
  controls.maxAzimuthAngle = THREE.MathUtils.degToRad(5);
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
loadOriginalModel();

// Ciclo: imprime (9 s) -> peça pronta girando (6 s) -> "desfaz" rápido (1,2 s) -> recomeça.
const PRINT_SECONDS = 9, HOLD_SECONDS = 6, UNPRINT_SECONDS = 1.2;
function updatePrint() {
  if (!printState.total || reducedMotion) return;
  const cycle = PRINT_SECONDS + HOLD_SECONDS + UNPRINT_SECONDS;
  const t = (animationClock.elapsedTime - printStartedAt) % cycle;
  const span = printState.maxY - printState.minY;
  const ease = (x) => x * x * (3 - 2 * x);
  let progress;
  if (t < PRINT_SECONDS) progress = ease(t / PRINT_SECONDS);
  else if (t < PRINT_SECONDS + HOLD_SECONDS) progress = 1;
  else progress = 1 - ease((t - PRINT_SECONDS - HOLD_SECONDS) / UNPRINT_SECONDS);
  layerUniforms.uCut.value = progress >= 1 ? printState.maxY + 1 : printState.minY + span * progress;
  if (layerCounter) {
    const layers = Math.round(progress * printState.total);
    layerCounter.textContent = progress >= 1 ? `PEÇA COMPLETA · ${printState.total} CAMADAS` : `CAMADA ${String(layers).padStart(3, "0")} / ${printState.total}`;
  }
}

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  // Reduz o custo de renderização em celulares sem prejudicar telas maiores.
  const pixelRatioLimit = width <= 800 ? 1.35 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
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

  if (autoSweepEnabled && !isInteracting && modelRoot.children.length && (animationClock.elapsedTime - modelReadyAt >= initialPoseHoldSeconds)) {
    const angle = controls.getAzimuthalAngle();
    const minAngle = controls.minAzimuthAngle;
    const maxAngle = controls.maxAzimuthAngle;
    const nextAngle = angle + sweepDirection * sweepSpeed * delta;

    if (nextAngle <= minAngle) sweepDirection = 1;
    else if (nextAngle >= maxAngle) sweepDirection = -1;

    const boundedAngle = THREE.MathUtils.clamp(
      angle + sweepDirection * sweepSpeed * delta,
      minAngle,
      maxAngle
    );
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta = boundedAngle;
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    camera.lookAt(controls.target);
  }

  updatePrint();
  controls.update();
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
