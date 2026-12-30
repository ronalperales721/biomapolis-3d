import * as THREE from 'three';

/**
 * Sistema de iluminación global + luces puntuales temáticas por bioma + transición suave
 * entre Día, Atardecer y Noche + helpers técnicos de diagnóstico (AxesHelper y CameraHelper).
 * @param {THREE.Scene} scene
 */
export function createLightingSystem(scene) {
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'lightingSystem';

  // 1. Luz hemisférica bicromática (cielo / rebote de suelo)
  const hemiLight = new THREE.HemisphereLight(0xd6ecff, 0x6b5b4b, 0.72);
  hemiLight.position.set(0, 80, 0);
  lightsGroup.add(hemiLight);

  // 2. Luz ambiental mínima de relleno para conservar lectura de texturas en sombra
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.22);
  lightsGroup.add(ambientLight);

  // 3. Luz direccional principal (Sol con mapa de sombras 2048x2048)
  const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.25);
  sunLight.position.set(-55, 82, 48);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 230;
  const d = 62;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  lightsGroup.add(sunLight);

  // Luz de contra-relleno suave para realzar bordes metálicos y nieve
  const rimLight = new THREE.DirectionalLight(0xbbe1ff, 0.42);
  rimLight.position.set(60, 42, -55);
  lightsGroup.add(rimLight);

  // 4. Luces puntuales temáticas por bioma y estructura central
  const biomeLights = {
    hub: new THREE.PointLight(0x60d5ff, 3.2, 34, 1.4),
    tundra: new THREE.PointLight(0x88e0ff, 1.6, 36, 1.5),
    desert: new THREE.PointLight(0xffb85c, 1.8, 38, 1.4),
    jungle: new THREE.PointLight(0x6ef2d6, 1.5, 34, 1.5),
    autumn: new THREE.PointLight(0xff943d, 2.0, 38, 1.4),
  };

  biomeLights.hub.position.set(0, 27.5, 0);
  biomeLights.tundra.position.set(-22, 9, -22);
  biomeLights.desert.position.set(24, 10, -22);
  biomeLights.jungle.position.set(-21, 9, 22);
  biomeLights.autumn.position.set(22, 9, 22);

  Object.values(biomeLights).forEach((l) => lightsGroup.add(l));
  scene.add(lightsGroup);

  // 5. Helpers técnicos de diagnóstico para sustentación (ocultos por defecto)
  const debugHelpersGroup = new THREE.Group();
  debugHelpersGroup.name = 'debugHelpersGroup';
  debugHelpersGroup.visible = false;

  const axesHelper = new THREE.AxesHelper(28);
  axesHelper.position.y = 0.6;
  const shadowCamHelper = new THREE.CameraHelper(sunLight.shadow.camera);
  debugHelpersGroup.add(axesHelper, shadowCamHelper);
  scene.add(debugHelpersGroup);

  // Preajustes objetivo del ciclo lumínico
  const PRESETS = {
    day: {
      sunColor: new THREE.Color(0xfff6e5),
      sunIntensity: 2.25,
      sunPos: new THREE.Vector3(-55, 82, 48),
      hemiSky: new THREE.Color(0xd6ecff),
      hemiGround: new THREE.Color(0x6b5b4b),
      hemiIntensity: 0.72,
      ambientIntensity: 0.22,
      rimIntensity: 0.42,
      biomeBoost: 1.0,
      fogColor: new THREE.Color(0xd6ebfa),
      fogDensity: 0.0020,
    },
    sunset: {
      sunColor: new THREE.Color(0xff9a52),
      sunIntensity: 2.05,
      sunPos: new THREE.Vector3(-78, 30, 38),
      hemiSky: new THREE.Color(0xffc694),
      hemiGround: new THREE.Color(0x4b3340),
      hemiIntensity: 0.62,
      ambientIntensity: 0.20,
      rimIntensity: 0.35,
      biomeBoost: 1.9,
      fogColor: new THREE.Color(0xf4b68c),
      fogDensity: 0.0027,
    },
    night: {
      sunColor: new THREE.Color(0x8bb4ff),
      sunIntensity: 0.55,
      sunPos: new THREE.Vector3(55, 68, -45),
      hemiSky: new THREE.Color(0x263f6b),
      hemiGround: new THREE.Color(0x151b2b),
      hemiIntensity: 0.42,
      ambientIntensity: 0.16,
      rimIntensity: 0.25,
      biomeBoost: 3.4,
      fogColor: new THREE.Color(0x0e1a30),
      fogDensity: 0.0033,
    },
  };

  let currentMode = 'day';
  let targetCfg = PRESETS.day;
  let currentBiomeBoost = 1.0;

  function applyImmediate(cfg) {
    sunLight.color.copy(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;
    sunLight.position.copy(cfg.sunPos);

    hemiLight.color.copy(cfg.hemiSky);
    hemiLight.groundColor.copy(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    ambientLight.intensity = cfg.ambientIntensity;
    rimLight.intensity = cfg.rimIntensity;
    currentBiomeBoost = cfg.biomeBoost;

    biomeLights.hub.intensity = 3.2 * currentBiomeBoost;
    biomeLights.tundra.intensity = 1.6 * currentBiomeBoost;
    biomeLights.desert.intensity = 1.8 * currentBiomeBoost;
    biomeLights.jungle.intensity = 1.5 * currentBiomeBoost;
    biomeLights.autumn.intensity = 2.0 * currentBiomeBoost;

    if (scene.fog) {
      scene.fog.color.copy(cfg.fogColor);
      scene.fog.density = cfg.fogDensity;
    }
  }

  function setMode(mode, immediate = false) {
    currentMode = PRESETS[mode] ? mode : 'day';
    targetCfg = PRESETS[currentMode];
    if (immediate) applyImmediate(targetCfg);
  }

  /** Interpola suavemente posición solar, colores, niebla e intensidades */
  function update(delta) {
    const alpha = Math.min(1, delta * 2.8);
    sunLight.color.lerp(targetCfg.sunColor, alpha);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetCfg.sunIntensity, alpha);
    sunLight.position.lerp(targetCfg.sunPos, alpha);

    hemiLight.color.lerp(targetCfg.hemiSky, alpha);
    hemiLight.groundColor.lerp(targetCfg.hemiGround, alpha);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetCfg.hemiIntensity, alpha);

    ambientLight.intensity = THREE.MathUtils.lerp(ambientLight.intensity, targetCfg.ambientIntensity, alpha);
    rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, targetCfg.rimIntensity, alpha);

    currentBiomeBoost = THREE.MathUtils.lerp(currentBiomeBoost, targetCfg.biomeBoost, alpha);
    biomeLights.hub.intensity = 3.2 * currentBiomeBoost;
    biomeLights.tundra.intensity = 1.6 * currentBiomeBoost;
    biomeLights.desert.intensity = 1.8 * currentBiomeBoost;
    biomeLights.jungle.intensity = 1.5 * currentBiomeBoost;
    biomeLights.autumn.intensity = 2.0 * currentBiomeBoost;

    if (scene.fog) {
      scene.fog.color.lerp(targetCfg.fogColor, alpha);
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetCfg.fogDensity, alpha);
    }

    if (debugHelpersGroup.visible) {
      shadowCamHelper.update();
    }
  }

  function setShadowsEnabled(enabled) {
    sunLight.castShadow = enabled;
  }

  function setDebugHelpersVisible(visible) {
    debugHelpersGroup.visible = Boolean(visible);
    if (debugHelpersGroup.visible) {
      shadowCamHelper.update();
    }
  }

  setMode('day', true);

  return {
    lightsGroup,
    sunLight,
    biomeLights,
    setMode,
    update,
    setShadowsEnabled,
    setDebugHelpersVisible,
    getMode: () => currentMode,
  };
}
