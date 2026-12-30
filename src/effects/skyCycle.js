import * as THREE from 'three';

/**
 * Cúpula celeste envolvente (SkyDome con ShaderMaterial de gradiente vertical), disco solar/lunar
 * y estrellas nocturnas con interpolación suave entre Día, Atardecer y Noche.
 */
export function createSkyCycle(scene) {
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x6cb8f0) },
    bottomColor: { value: new THREE.Color(0xe5f4fc) },
    offset: { value: 18.0 },
    exponent: { value: 0.65 },
  };

  const skyGeo = new THREE.SphereGeometry(240, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        float t = pow(max(h, 0.0), exponent);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'skyDome';
  scene.add(skyDome);

  // Astro visible (Sol / Luna) que sigue suavemente la dirección de la luz principal
  const celestialMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
  const celestialOrb = new THREE.Mesh(new THREE.SphereGeometry(6.5, 20, 20), celestialMat);
  celestialOrb.position.set(-100, 140, 80);
  scene.add(celestialOrb);

  // Estrellas visibles progresivamente en Atardecer y Noche
  const starCount = 520;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.46;
    const r = 215;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f2ff,
    size: 1.55,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const SKY_PRESETS = {
    day: {
      top: new THREE.Color(0x6cb8f0),
      bottom: new THREE.Color(0xe5f4fc),
      stars: 0.0,
      orbColor: new THREE.Color(0xfff5cc),
      orbPos: new THREE.Vector3(-105, 145, 85),
    },
    sunset: {
      top: new THREE.Color(0x3b4d82),
      bottom: new THREE.Color(0xffb37a),
      stars: 0.28,
      orbColor: new THREE.Color(0xff944d),
      orbPos: new THREE.Vector3(-155, 52, 72),
    },
    night: {
      top: new THREE.Color(0x060c1f),
      bottom: new THREE.Color(0x162b4d),
      stars: 0.92,
      orbColor: new THREE.Color(0xdbeafe),
      orbPos: new THREE.Vector3(105, 128, -88),
    },
  };

  let target = SKY_PRESETS.day;

  function setMode(mode, immediate = false) {
    target = SKY_PRESETS[mode] || SKY_PRESETS.day;
    if (immediate) {
      skyUniforms.topColor.value.copy(target.top);
      skyUniforms.bottomColor.value.copy(target.bottom);
      starMat.opacity = target.stars;
      celestialMat.color.copy(target.orbColor);
      celestialOrb.position.copy(target.orbPos);
    }
  }

  setMode('day', true);

  return {
    skyDome,
    stars,
    setMode,
    update(delta) {
      const alpha = Math.min(1, delta * 2.8);
      skyUniforms.topColor.value.lerp(target.top, alpha);
      skyUniforms.bottomColor.value.lerp(target.bottom, alpha);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, target.stars, alpha);
      celestialMat.color.lerp(target.orbColor, alpha);
      celestialOrb.position.lerp(target.orbPos, alpha);

      if (starMat.opacity > 0.01) {
        stars.rotation.y += 0.012 * delta;
      }
    },
  };
}
