import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_PRESETS } from '../core/camera.js';

/**
 * Configura OrbitControls con amortiguación y límites físicos, transiciones suaves lerp
 * hacia los presets [0]–[4], y modo cámara subjetiva en primera persona a bordo del monorriel [5].
 */
export function createCameraControls(camera, domElement, callbacks = {}) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 16;
  controls.maxDistance = 135;
  controls.minPolarAngle = 0.14;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.enablePan = true;
  controls.target.copy(CAMERA_PRESETS.overview.target);

  let isTransitioning = false;
  let isMonorailRide = false;
  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const ridePos = new THREE.Vector3();
  const rideLook = new THREE.Vector3();

  controls.addEventListener('start', () => {
    isTransitioning = false;
  });

  function goToPreset(presetKey) {
    if (presetKey === 'monorail') {
      isMonorailRide = true;
      isTransitioning = false;
      controls.enabled = false;
      if (callbacks.onPresetChange) callbacks.onPresetChange('monorail');
      return;
    }

    isMonorailRide = false;
    controls.enabled = true;
    const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.overview;
    desiredPos.copy(preset.position);
    desiredTarget.copy(preset.target);
    isTransitioning = true;
    if (callbacks.onPresetChange) {
      callbacks.onPresetChange(presetKey);
    }
  }

  const handleKeyDown = (event) => {
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

    switch (event.key.toLowerCase()) {
      case '0':
      case 'escape':
        goToPreset('overview');
        break;
      case '1':
        goToPreset('tundra');
        break;
      case '2':
        goToPreset('desert');
        break;
      case '3':
        goToPreset('jungle');
        break;
      case '4':
        goToPreset('autumn');
        break;
      case '5':
        goToPreset(isMonorailRide ? 'overview' : 'monorail');
        break;
      case 'r':
        goToPreset('overview');
        break;
      case ' ':
        event.preventDefault();
        if (callbacks.onTogglePause) callbacks.onTogglePause();
        break;
      case 'l':
        if (callbacks.onCycleLight) callbacks.onCycleLight();
        break;
      case 'h':
        if (callbacks.onToggleHelpers) callbacks.onToggleHelpers();
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', handleKeyDown);

  return {
    controls,
    goToPreset,
    isRidingMonorail: () => isMonorailRide,
    update(delta, getMonorailPose) {
      if (isMonorailRide && getMonorailPose) {
        getMonorailPose(ridePos, rideLook);
        const smooth = Math.min(1, delta * 8.0);
        camera.position.lerp(ridePos, smooth);
        controls.target.lerp(rideLook, smooth);
        camera.lookAt(controls.target);
        if (callbacks.onRidePosition) {
          callbacks.onRidePosition(ridePos.x, ridePos.z);
        }
        return;
      }

      if (isTransitioning) {
        const lerpAlpha = Math.min(1, delta * 4.5);
        camera.position.lerp(desiredPos, lerpAlpha);
        controls.target.lerp(desiredTarget, lerpAlpha);

        if (
          camera.position.distanceTo(desiredPos) < 0.15 &&
          controls.target.distanceTo(desiredTarget) < 0.15
        ) {
          camera.position.copy(desiredPos);
          controls.target.copy(desiredTarget);
          isTransitioning = false;
        }
      }

      const panR = Math.hypot(controls.target.x, controls.target.z);
      if (panR > 42) {
        const scale = 42 / panR;
        controls.target.x *= scale;
        controls.target.z *= scale;
      }
      controls.target.y = Math.max(0, Math.min(22, controls.target.y));

      controls.update();
    },
    dispose() {
      window.removeEventListener('keydown', handleKeyDown);
      controls.dispose();
    },
  };
}
