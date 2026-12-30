import * as THREE from 'three';

// Núcleo de Three.js
import { createScene } from './core/scene.js';
import { createCamera } from './core/camera.js';
import { createRenderer } from './core/renderer.js';
import { createLightingSystem } from './core/lights.js';

// Utilidades
import { createTextureManager } from './utils/textureManager.js';

// Estructuras globales de la ciudad
import { createPlatformBase } from './structures/platformBase.js';
import { createClimateWalls } from './structures/climateWalls.js';
import { createCentralHub } from './structures/centralHub.js';
import { createMonorail } from './structures/monorail.js';

// Cuatro biomas independientes (optimizados con InstancedMesh)
import { createTundraBiome } from './biomes/tundraBiome.js';
import { createDesertBiome } from './biomes/desertBiome.js';
import { createJungleBiome } from './biomes/jungleBiome.js';
import { createAutumnBiome } from './biomes/autumnBiome.js';

// Efectos atmosféricos, post-procesamiento Bloom y audio Web Audio API
import { createWeatherParticles } from './effects/weatherParticles.js';
import { createWaterAnimation } from './effects/waterAnimation.js';
import { createSkyCycle } from './effects/skyCycle.js';
import { createPostProcessing } from './effects/postProcessing.js';
import { createAmbientAudio } from './effects/ambientAudio.js';

// Interacción con el usuario
import { createCameraControls } from './interaction/controls.js';
import { createRaycasterInteraction } from './interaction/raycaster.js';
import { createUIPanel } from './interaction/uiPanel.js';

/**
 * Punto de entrada principal de Biomápolis 3D (100 % Three.js modular).
 * Ensambla el grafo jerárquico cityRootGroup, post-procesamiento Bloom, audio ambiental
 * y el bucle de animación controlado por THREE.Clock.
 */
function initApp() {
  const container = document.getElementById('canvas-container');

  // 1. Inicializar núcleo (Scene, PerspectiveCamera, WebGLRenderer, Luces y Post-Procesamiento)
  const scene = createScene();
  const camera = createCamera(container.clientWidth, container.clientHeight);
  const renderer = createRenderer(container);
  const lighting = createLightingSystem(scene);
  const sky = createSkyCycle(scene);
  const postFX = createPostProcessing(renderer, scene, camera, container.clientWidth, container.clientHeight);
  const audio = createAmbientAudio();

  // 2. Cargar biblioteca local de texturas PBR
  const { textures } = createTextureManager(renderer);

  // 3. Construir jerarquía raíz de la ciudad (cityRootGroup)
  const cityRootGroup = new THREE.Group();
  cityRootGroup.name = 'cityRootGroup';

  const platformBase = createPlatformBase();
  const climateWalls = createClimateWalls(textures);
  const centralHub = createCentralHub(textures);
  const monorail = createMonorail(textures);

  const tundraBiome = createTundraBiome(textures);
  const desertBiome = createDesertBiome(textures);
  const jungleBiome = createJungleBiome(textures);
  const autumnBiome = createAutumnBiome(textures);

  const weatherParticles = createWeatherParticles(textures.particles);
  const waterAnimation = createWaterAnimation({
    riverNormal: jungleBiome.animatedTextures[0],
    waterfallMap: jungleBiome.animatedTextures[1],
    oasisNormal: desertBiome.animatedTextures[0],
  });

  cityRootGroup.add(
    platformBase,
    climateWalls.group,
    centralHub.group,
    monorail.group,
    tundraBiome.group,
    desertBiome.group,
    jungleBiome.group,
    autumnBiome.group,
    weatherParticles.group
  );
  scene.add(cityRootGroup);

  // 4. Estado interactivo de la simulación
  const LIGHT_MODES = ['day', 'sunset', 'night'];
  let currentLightIdx = 0;
  let animationSpeed = 1.0;
  let isPaused = false;
  let helpersVisible = false;
  let simElapsed = 0;

  function applyLightingMode(mode) {
    const idx = LIGHT_MODES.indexOf(mode);
    currentLightIdx = idx >= 0 ? idx : 0;
    lighting.setMode(mode);
    sky.setMode(mode);
    postFX.setMode(mode);
    jungleBiome.setNightMode(mode);

    const boost = mode === 'night' ? 2.2 : mode === 'sunset' ? 1.45 : 1.0;
    climateWalls.setNightBoost(boost);
    centralHub.setNightBoost(boost);
    ui.setActiveLightButton(mode);
  }

  function togglePause() {
    isPaused = !isPaused;
    ui.setPausedState(isPaused);
  }

  function cycleLighting() {
    const nextMode = LIGHT_MODES[(currentLightIdx + 1) % LIGHT_MODES.length];
    applyLightingMode(nextMode);
  }

  function toggleHelpers(forceValue) {
    helpersVisible = typeof forceValue === 'boolean' ? forceValue : !helpersVisible;
    lighting.setDebugHelpersVisible(helpersVisible);
    ui.setHelpersChecked(helpersVisible);
  }

  function setWireframeMode(enabled) {
    cityRootGroup.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if ('wireframe' in m) m.wireframe = enabled;
        });
      }
    });
  }

  // 5. Configurar HUD, controles de cámara (con vista Monorriel [5]) y Raycaster
  const ui = createUIPanel({
    onSelectView: (viewKey) => {
      cameraCtrl.goToPreset(viewKey);
      if (viewKey !== 'monorail') audio.setZone(viewKey);
    },
    onSelectLight: (mode) => applyLightingMode(mode),
    onSpeedChange: (val) => {
      animationSpeed = val;
    },
    onTogglePause: () => togglePause(),
    onToggleParticles: (visible) => weatherParticles.setVisible(visible),
    onToggleShadows: (enabled) => {
      renderer.shadowMap.enabled = enabled;
      lighting.setShadowsEnabled(enabled);
      renderer.shadowMap.needsUpdate = true;
    },
    onToggleBloom: (enabled) => postFX.setEnabled(enabled),
    onToggleAudio: (enabled) => audio.setEnabled(enabled),
    onToggleHelpers: (visible) => toggleHelpers(visible),
    onToggleWireframe: (enabled) => setWireframeMode(enabled),
  });

  const cameraCtrl = createCameraControls(camera, renderer.domElement, {
    onPresetChange: (key) => {
      ui.setActiveBiomeButton(key);
      if (key !== 'monorail') audio.setZone(key);
    },
    onRidePosition: (x, z) => audio.setZoneFromPosition(x, z),
    onTogglePause: () => togglePause(),
    onCycleLight: () => cycleLighting(),
    onToggleHelpers: () => toggleHelpers(),
  });

  const raycasterCtrl = createRaycasterInteraction(camera, renderer.domElement, cityRootGroup, (meta) => {
    ui.showInfoCard(meta);
  });

  // 6. Adaptación responsiva al redimensionar la ventana
  const handleResize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    postFX.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  // Liberación limpia de recursos al cerrar la pestaña
  window.addEventListener('beforeunload', () => {
    window.removeEventListener('resize', handleResize);
    cameraCtrl.dispose();
    raycasterCtrl.dispose();
    audio.dispose();
    postFX.dispose();
    renderer.dispose();
  });

  // 7. Bucle principal de animación y renderizado (THREE.Clock independiente de FPS)
  const clock = new THREE.Clock();
  let frameCounter = 0;
  let fpsTimer = 0;

  function animate() {
    requestAnimationFrame(animate);

    const rawDelta = Math.min(clock.getDelta(), 0.05);
    const simDelta = isPaused ? 0 : rawDelta * animationSpeed;
    simElapsed += simDelta;

    // Transiciones suaves de iluminación, cielo y Bloom siempre activas (incluso en pausa)
    lighting.update(rawDelta);
    sky.update(rawDelta);
    postFX.update(rawDelta);
    raycasterCtrl.update(rawDelta);

    if (simDelta > 0) {
      climateWalls.update(simDelta, simElapsed);
      centralHub.update(simDelta, simElapsed);
      monorail.update(simDelta, simElapsed);
      tundraBiome.update(simDelta, simElapsed);
      desertBiome.update(simDelta, simElapsed);
      jungleBiome.update(simDelta, simElapsed);
      autumnBiome.update(simDelta, simElapsed);
      weatherParticles.update(simDelta, simElapsed);
      waterAnimation.update(simDelta);
    }

    cameraCtrl.update(rawDelta, monorail.getLeadCameraPose);
    postFX.render();

    frameCounter++;
    fpsTimer += rawDelta;
    if (fpsTimer >= 0.5) {
      const fps = Math.round(frameCounter / fpsTimer);
      ui.updatePerformance(fps, postFX.getSceneDrawCalls());
      frameCounter = 0;
      fpsTimer = 0;
    }
  }

  animate();
}

initApp();
