import * as THREE from 'three';

/**
 * Presets de cámara coherentes con el boceto técnico (Sección 13) y la vista 3/4 (Sección 18).
 * Con cámara mirando desde +Z hacia -Z:
 *   Top-Left (-X, -Z): Tundra Helada
 *   Top-Right (+X, -Z): Desierto Cálido
 *   Bottom-Left (-X, +Z): Selva Tropical
 *   Bottom-Right (+X, +Z): Valle Seco Otoñal
 */
export const CAMERA_PRESETS = {
  overview: {
    label: 'Vista Panorámica',
    position: new THREE.Vector3(0, 62, 82),
    target: new THREE.Vector3(0, 1.5, 0),
  },
  tundra: {
    label: 'Distrito Tundra Helada',
    position: new THREE.Vector3(-48, 25, -42),
    target: new THREE.Vector3(-23, 2, -22),
  },
  desert: {
    label: 'Distrito Desierto Cálido',
    position: new THREE.Vector3(48, 25, -42),
    target: new THREE.Vector3(23, 2, -22),
  },
  jungle: {
    label: 'Distrito Selva Tropical',
    position: new THREE.Vector3(-46, 24, 46),
    target: new THREE.Vector3(-21, 2.5, 21),
  },
  autumn: {
    label: 'Distrito Valle Otoñal',
    position: new THREE.Vector3(35, 25, 53),
    target: new THREE.Vector3(26, 3.0, 16),
  },
  hub: {
    label: 'Torre Central de Control Climático',
    position: new THREE.Vector3(18, 20, 22),
    target: new THREE.Vector3(0, 9, 0),
  },
};

/**
 * Crea la cámara en perspectiva principal (FOV 48°, near 0.5, far 500).
 * @param {number} width
 * @param {number} height
 * @returns {THREE.PerspectiveCamera}
 */
export function createCamera(width, height) {
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 500);
  camera.position.copy(CAMERA_PRESETS.overview.position);
  camera.lookAt(CAMERA_PRESETS.overview.target);
  return camera;
}
