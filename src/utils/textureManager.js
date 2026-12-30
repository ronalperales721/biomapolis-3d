import * as THREE from 'three';

/**
 * Gestor centralizado de texturas PBR (TextureLoader con caché, SRGBColorSpace y RepeatWrapping)
 * y generadores de CanvasTexture para partículas climáticas suaves.
 */
export function createTextureManager(renderer) {
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  /**
   * Carga una textura local desde public/textures/... usando ruta relativa a BASE_URL
   * para funcionar tanto en localhost como en subrutas (GitHub Pages) o dominios raíz (Netlify).
   */
  const baseUrl = import.meta.env.BASE_URL || './';

  function load(path, { repeatX = 1, repeatY = 1, isColor = true } = {}) {
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    const resolvedUrl = `${baseUrl}${cleanPath}`;
    const key = `${resolvedUrl}|${repeatX}|${repeatY}|${isColor}`;
    if (cache.has(key)) return cache.get(key);

    const tex = loader.load(resolvedUrl);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;

    cache.set(key, tex);
    return tex;
  }

  /** Genera un sprite radial suave en CanvasTexture para nieve, polvo o lluvia */
  function createSoftParticleTexture(innerColor = '#ffffff', shape = 'circle') {
    const key = `particle|${innerColor}|${shape}`;
    if (cache.has(key)) return cache.get(key);

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (shape === 'leaf') {
      // Silueta estilizada de hoja otoñal
      ctx.translate(size / 2, size / 2);
      ctx.rotate(-0.35);
      ctx.fillStyle = innerColor;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(18, -8, 12, 12);
      ctx.quadraticCurveTo(0, 24, 0, 24);
      ctx.quadraticCurveTo(-12, 12, -18, -8);
      ctx.quadraticCurveTo(0, -24, 0, -24);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'rain') {
      const grad = ctx.createLinearGradient(0, 4, 0, size - 4);
      grad.addColorStop(0, 'rgba(200,240,255,0)');
      grad.addColorStop(0.5, 'rgba(210,248,255,0.92)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(size / 2 - 2.5, 4, 5, size - 8);
    } else {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(0.45, innerColor);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, tex);
    return tex;
  }

  /** Precarga y agrupa el catálogo completo de texturas PBR de los 4 biomas y muros */
  const textures = {
    tundra: {
      snowMap: load('/textures/tundra/nieve_albedo.png', { repeatX: 6, repeatY: 6 }),
      snowNormal: load('/textures/tundra/nieve_normal.png', { repeatX: 6, repeatY: 6, isColor: false }),
      iceMap: load('/textures/tundra/hielo_grietas_albedo.png', { repeatX: 2.5, repeatY: 2.5 }),
      iceNormal: load('/textures/tundra/hielo_grietas_normal.png', { repeatX: 2.5, repeatY: 2.5, isColor: false }),
      woodMap: load('/textures/tundra/madera_nevada.png', { repeatX: 2, repeatY: 2 }),
    },
    desert: {
      sandMap: load('/textures/desert/arena_ondas_albedo.png', { repeatX: 6, repeatY: 6 }),
      sandNormal: load('/textures/desert/arena_ondas_normal.png', { repeatX: 6, repeatY: 6, isColor: false }),
      adobeMap: load('/textures/desert/adobe_albedo.png', { repeatX: 2, repeatY: 2 }),
      adobeNormal: load('/textures/desert/adobe_normal.png', { repeatX: 2, repeatY: 2, isColor: false }),
      sandstoneMap: load('/textures/desert/arenisca_albedo.png', { repeatX: 2, repeatY: 2 }),
      palmAlpha: load('/textures/desert/palmera_alpha.png', { repeatX: 1, repeatY: 1, isColor: false }),
    },
    jungle: {
      earthMap: load('/textures/jungle/tierra_musgo_albedo.png', { repeatX: 6, repeatY: 6 }),
      earthNormal: load('/textures/jungle/tierra_musgo_normal.png', { repeatX: 6, repeatY: 6, isColor: false }),
      barkMap: load('/textures/jungle/corteza_albedo.png', { repeatX: 1.5, repeatY: 3 }),
      rockMap: load('/textures/jungle/roca_musgo_albedo.png', { repeatX: 2, repeatY: 2 }),
      waterNormal: load('/textures/jungle/agua_normal.png', { repeatX: 3, repeatY: 6, isColor: false }),
      waterfallMap: load('/textures/jungle/cascada_espuma.png', { repeatX: 1.2, repeatY: 2.5 }),
    },
    autumn: {
      soilMap: load('/textures/autumn/suelo_seco_albedo.png', { repeatX: 6, repeatY: 6 }),
      soilNormal: load('/textures/autumn/suelo_seco_normal.png', { repeatX: 6, repeatY: 6, isColor: false }),
      cobbleMap: load('/textures/autumn/adoquines_albedo.png', { repeatX: 1.5, repeatY: 10 }),
      brickMap: load('/textures/autumn/ladrillo_albedo.png', { repeatX: 2, repeatY: 2 }),
      oakMap: load('/textures/autumn/madera_roble_albedo.png', { repeatX: 2, repeatY: 2 }),
      shingleMap: load('/textures/autumn/tejas_albedo.png', { repeatX: 2, repeatY: 2 }),
    },
    walls: {
      concreteMap: load('/textures/walls/concreto_muro_albedo.png', { repeatX: 4, repeatY: 1.5 }),
      concreteNormal: load('/textures/walls/concreto_muro_normal.png', { repeatX: 4, repeatY: 1.5, isColor: false }),
      metalMap: load('/textures/walls/metal_turbina_albedo.png', { repeatX: 2, repeatY: 2 }),
      ventMap: load('/textures/walls/panel_climatico_albedo.png', { repeatX: 1, repeatY: 1 }),
    },
    particles: {
      snow: createSoftParticleTexture('rgba(255,255,255,0.95)', 'circle'),
      sand: createSoftParticleTexture('rgba(246,204,132,0.85)', 'circle'),
      rain: createSoftParticleTexture('rgba(200,242,255,0.9)', 'rain'),
      leaf: createSoftParticleTexture('#ffffff', 'leaf'),
    },
  };

  return { load, textures, createSoftParticleTexture };
}
