import * as THREE from 'three';

/**
 * Crea y configura la escena raíz de Three.js con niebla atmosférica sutil.
 * @returns {THREE.Scene}
 */
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcde6f8);
  // Niebla exponencial sutil que aporta profundidad atmosférica sin ocultar el diorama
  scene.fog = new THREE.FogExp2(0xd8ecfa, 0.0022);
  return scene;
}
