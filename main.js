import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

// Camera
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  10000
);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

// Controls - disabled during intro animation
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enabled = false;

// Basic lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 1);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(10, 20, 10);
scene.add(directionalLight);

// Animation state
let currentAnimation = null;
let modelCenter = new THREE.Vector3(0, 0, 0);
let modelSize = new THREE.Vector3(0, 0, 0);

// Easing functions
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Intro animation parameters
const introConfig = {
  duration: 4000,
  startDistance: 200,
  endDistance: 80,
  startHeight: 100,
  endHeight: 40,
  spiralRotations: 1.2,
  startAngle: Math.PI * 0.5,
  endAngle: Math.PI * 1.25, // End at this specific angle (tree on left)
};

function startIntroAnimation(center) {
  modelCenter.copy(center);
  controls.target.copy(center);

  const startTime = performance.now();

  currentAnimation = {
    startTime,
    duration: introConfig.duration,
    update: (currentTime) => {
      const elapsed = currentTime - startTime;
      const rawProgress = Math.min(elapsed / introConfig.duration, 1);
      const progress = easeOutCubic(rawProgress);

      // Spiral angle
      const angle = introConfig.startAngle + progress * (introConfig.endAngle - introConfig.startAngle + introConfig.spiralRotations * Math.PI * 2);

      // Distance from center
      const distance = THREE.MathUtils.lerp(introConfig.startDistance, introConfig.endDistance, progress);

      // Height
      const height = THREE.MathUtils.lerp(introConfig.startHeight, introConfig.endHeight, progress);

      // Calculate camera position
      camera.position.x = center.x + Math.cos(angle) * distance;
      camera.position.z = center.z + Math.sin(angle) * distance;
      camera.position.y = center.y + height;

      camera.lookAt(center);

      if (rawProgress >= 1) {
        currentAnimation = null;
        console.log('Intro animation complete');

        // Trigger title animation
        const titleContainer = document.getElementById('title-container');
        titleContainer.classList.add('animate');

        // Show continue button after title animation
        setTimeout(() => {
          document.getElementById('continue-btn').classList.add('visible');
        }, 1200);
      }
    }
  };
}

function startContinueAnimation() {
  const startTime = performance.now();
  const duration = 2000;

  // Store starting position
  const startPos = camera.position.clone();
  const startLookAt = modelCenter.clone();

  // End position - close up, on the island, looking at the portal
  // Camera positioned near the tree/hay bales area, looking toward portal
  const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);

  // Position camera close to the island surface, offset toward the tree side
  const endPos = new THREE.Vector3(
    modelCenter.x - maxDim * 0.36,  // Shifted right (was -0.40)
    modelCenter.y + maxDim * 0.30,  // Higher up
    modelCenter.z + maxDim * 0.2    // In front, near edge
  );

  // Look toward the portal area (slightly back and up from center)
  const endLookAt = new THREE.Vector3(
    modelCenter.x + maxDim * 0.16,  // Shifted right (was 0.12)
    modelCenter.y + maxDim * 0.08,  // At portal height
    modelCenter.z - maxDim * 0.1    // Back toward portal
  );

  // Temp vector for interpolating look-at target
  const currentLookAt = new THREE.Vector3();

  currentAnimation = {
    startTime,
    duration,
    update: (currentTime) => {
      const elapsed = currentTime - startTime;
      const rawProgress = Math.min(elapsed / duration, 1);
      const progress = easeInOutCubic(rawProgress);

      // Interpolate camera position
      camera.position.lerpVectors(startPos, endPos, progress);

      // Interpolate look-at target
      currentLookAt.lerpVectors(startLookAt, endLookAt, progress);
      camera.lookAt(currentLookAt);

      if (rawProgress >= 1) {
        currentAnimation = null;
        controls.target.copy(endLookAt);
        controls.enabled = true;
        controls.update();

        // Show controls info
        document.getElementById('info').classList.add('visible');
        console.log('Continue animation complete - controls enabled');
      }
    }
  };
}

// Continue button handler
document.getElementById('continue-btn').addEventListener('click', () => {
  // Hide title and button
  const titleContainer = document.getElementById('title-container');
  titleContainer.style.transition = 'opacity 0.5s ease';
  titleContainer.style.opacity = '0';

  setTimeout(() => {
    titleContainer.style.display = 'none';
    startContinueAnimation();
  }, 500);
});

// Load the GLB model
const loader = new GLTFLoader();
const loadingElement = document.getElementById('loading');

loader.load(
  '/skyblock2.glb',
  (gltf) => {
    const model = gltf.scene;
    scene.add(model);

    // Calculate model center and size
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    modelSize.copy(size);

    // Adjust intro config based on model size
    const maxDim = Math.max(size.x, size.y, size.z);
    introConfig.startDistance = maxDim * 3;
    introConfig.endDistance = maxDim * 1.2;
    introConfig.startHeight = maxDim * 1.5;
    introConfig.endHeight = maxDim * 0.5;

    loadingElement.style.display = 'none';
    console.log('Model loaded, starting intro animation');
    console.log('Model center:', center);
    console.log('Model size:', size);

    startIntroAnimation(center);
  },
  (progress) => {
    const percent = (progress.loaded / progress.total * 100).toFixed(1);
    loadingElement.textContent = `Loading model... ${percent}%`;
  },
  (error) => {
    console.error('Error loading model:', error);
    loadingElement.textContent = 'Error loading model!';
  }
);

// Handle window resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
function animate(currentTime) {
  requestAnimationFrame(animate);

  if (currentAnimation) {
    currentAnimation.update(currentTime);
  } else if (controls.enabled) {
    controls.update();
  }

  renderer.render(scene, camera);
}

animate();
