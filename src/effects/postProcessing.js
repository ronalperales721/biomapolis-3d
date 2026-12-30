import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Pipeline de post-procesamiento ligero con UnrealBloomPass selectivo.
 * Usa un umbral alto (threshold = 0.90) para que solo brillen los emisivos
 * (núcleo de la torre, túneles, faroles, ventanas y luciérnagas) sin quemar la nieve ni la arena.
 */
export function createPostProcessing(renderer, scene, camera, width, height) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);

  // Capturar los draw calls reales de la escena justo después de RenderPass (antes del quad de Bloom/OutputPass)
  let sceneDrawCalls = 0;
  const origRender = renderPass.render.bind(renderPass);
  renderPass.render = (ren, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRender(ren, writeBuffer, readBuffer, deltaTime, maskActive);
    sceneDrawCalls = ren.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.20, // strength inicial (Día)
    0.42, // radius suave
    0.90  // threshold alto: solo fuentes luminosas emisivas
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const STRENGTH_BY_MODE = {
    day: 0.18,
    sunset: 0.36,
    night: 0.62,
  };

  let enabled = true;
  let targetStrength = STRENGTH_BY_MODE.day;

  return {
    composer,
    bloomPass,
    getSceneDrawCalls: () => (enabled ? sceneDrawCalls : renderer.info.render.calls),
    setEnabled(flag) {
      enabled = Boolean(flag);
      bloomPass.enabled = enabled;
    },
    setMode(mode) {
      targetStrength = STRENGTH_BY_MODE[mode] ?? STRENGTH_BY_MODE.day;
    },
    setSize(w, h) {
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    },
    update(delta) {
      const alpha = Math.min(1, delta * 3.0);
      bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, targetStrength, alpha);
    },
    render() {
      if (enabled) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    dispose() {
      composer.dispose();
    },
  };
}
