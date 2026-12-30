import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Funciones fábrica reutilizables optimizadas con THREE.InstancedMesh y mergeGeometries
 * para mantener bajos los draw calls (< 350 DC) sin perder riqueza geométrica ni sombras.
 */

const _dummy = new THREE.Object3D();

/** Combina de forma segura un arreglo de BufferGeometries normalizando índices */
export function safeMergeGeometries(geometries) {
  const normalized = geometries.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!ng.attributes.normal) ng.computeVertexNormals();
    // Asegurar conjunto uniforme de atributos (position, normal, uv)
    for (const key of Object.keys(ng.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        ng.deleteAttribute(key);
      }
    }
    return ng;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

/** Habilita castShadow y receiveShadow en todas las mallas e InstancedMesh de un Object3D */
export function enableShadows(object, cast = true, receive = true) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}

/** Asigna metadatos de bioma/hito a todos los descendientes para detección con Raycaster */
export function tagInteractive(object, metadata, overwrite = false) {
  object.traverse((child) => {
    if (child.isMesh) {
      if (overwrite || !child.userData || !child.userData.landmarkId) {
        child.userData = { ...child.userData, ...metadata };
      }
    }
  });
  return object;
}

// Materiales compartidos reutilizables para reducir cambios de estado WebGL
const SHARED = {
  pineTrunkMat: new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 }),
  pineFoliageMat: new THREE.MeshStandardMaterial({ color: 0x245e63, roughness: 0.85 }),
  pineSnowMat: new THREE.MeshStandardMaterial({ color: 0xf2f8ff, roughness: 0.82 }),
  cactusMat: new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.82 }),
  autumnTrunkMat: new THREE.MeshStandardMaterial({ color: 0x623d24, roughness: 0.92 }),
  lampPoleMat: new THREE.MeshStandardMaterial({ color: 0x2c3645, metalness: 0.65, roughness: 0.4 }),
  windowGlowMat: new THREE.MeshStandardMaterial({
    color: 0xffdf8e,
    emissive: 0xffaa33,
    emissiveIntensity: 1.05,
    roughness: 0.3,
  }),
};

/**
 * Construye un cuadrante circular de terreno en BufferGeometry con relieve personalizado.
 */
export function createSectorTerrainGeometry({
  startAngle,
  endAngle,
  innerRadius = 10.6,
  outerRadius = 49.5,
  radialSegments = 40,
  angularSegments = 44,
  heightFn,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= radialSegments; ir++) {
    const vr = ir / radialSegments;
    const r = innerRadius + vr * (outerRadius - innerRadius);

    for (let ia = 0; ia <= angularSegments; ia++) {
      const va = ia / angularSegments;
      const angle = startAngle + va * (endAngle - startAngle);
      const x = r * Math.cos(angle);
      const z = r * Math.sin(angle);
      const y = heightFn ? heightFn(x, z) : 0;

      positions.push(x, y, z);
      uvs.push((x + 50) / 100, (z + 50) / 100);
    }
  }

  const stride = angularSegments + 1;
  for (let ir = 0; ir < radialSegments; ir++) {
    for (let ia = 0; ia < angularSegments; ia++) {
      const a = ir * stride + ia;
      const b = (ir + 1) * stride + ia;
      const c = (ir + 1) * stride + (ia + 1);
      const d = ir * stride + (ia + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Construye un bosque completo de pinos nevados usando únicamente 3 InstancedMesh
 * (troncos, follaje multicapa combinado y copos de nieve combinados) => 3 draw calls en total.
 * @param {Array<{x:number, y:number, z:number, scale:number, rotY:number}>} items
 */
export function createInstancedSnowyPines(items) {
  const group = new THREE.Group();
  group.name = 'instancedSnowyPines';
  const count = items.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.3, 7);
  trunkGeo.translate(0, 0.65, 0);

  const tiers = [
    { y: 1.75, r: 1.35, h: 1.85 },
    { y: 2.85, r: 1.05, h: 1.65 },
    { y: 3.85, r: 0.72, h: 1.45 },
  ];
  const foliageGeo = safeMergeGeometries(
    tiers.map((t) => {
      const g = new THREE.ConeGeometry(t.r, t.h, 8);
      g.translate(0, t.y, 0);
      return g;
    })
  );
  const snowGeo = safeMergeGeometries(
    tiers.map((t) => {
      const g = new THREE.ConeGeometry(t.r * 0.84, t.h * 0.56, 8);
      g.translate(0, t.y + t.h * 0.24, 0);
      return g;
    })
  );

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, SHARED.pineTrunkMat, count);
  const foliageMesh = new THREE.InstancedMesh(foliageGeo, SHARED.pineFoliageMat, count);
  const snowMesh = new THREE.InstancedMesh(snowGeo, SHARED.pineSnowMat, count);

  items.forEach((it, i) => {
    _dummy.position.set(it.x, it.y, it.z);
    _dummy.rotation.set(0, it.rotY, 0);
    _dummy.scale.setScalar(it.scale);
    _dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, _dummy.matrix);
    foliageMesh.setMatrixAt(i, _dummy.matrix);
    snowMesh.setMatrixAt(i, _dummy.matrix);
  });

  [trunkMesh, foliageMesh, snowMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  return enableShadows(group);
}

/**
 * Construye todos los cactus columnares del desierto en 1 único InstancedMesh (1 draw call total).
 * @param {Array<{x:number, y:number, z:number, scale:number, rotY:number}>} items
 */
export function createInstancedCacti(items) {
  const count = items.length;
  const parts = [];
  const mainH = 2.6;

  const stem = new THREE.CylinderGeometry(0.28, 0.34, mainH, 8);
  stem.translate(0, mainH / 2, 0);
  parts.push(stem);

  const cap = new THREE.SphereGeometry(0.28, 8, 8);
  cap.translate(0, mainH, 0);
  parts.push(cap);

  const addArmGeo = (side, hStart, armH) => {
    const horiz = new THREE.CylinderGeometry(0.18, 0.2, 0.65, 7);
    horiz.rotateZ(Math.PI / 2);
    horiz.translate(side * 0.45, hStart, 0);
    parts.push(horiz);

    const vert = new THREE.CylinderGeometry(0.18, 0.19, armH, 7);
    vert.translate(side * 0.72, hStart + armH / 2, 0);
    parts.push(vert);

    const tip = new THREE.SphereGeometry(0.18, 7, 7);
    tip.translate(side * 0.72, hStart + armH, 0);
    parts.push(tip);
  };
  addArmGeo(1, 1.15, 0.95);
  addArmGeo(-1, 1.48, 0.75);

  const cactusGeo = safeMergeGeometries(parts);
  parts.forEach((p) => p.dispose());

  const mesh = new THREE.InstancedMesh(cactusGeo, SHARED.cactusMat, count);
  items.forEach((it, i) => {
    _dummy.position.set(it.x, it.y, it.z);
    _dummy.rotation.set(0, it.rotY, 0);
    _dummy.scale.setScalar(it.scale);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return enableShadows(mesh);
}

/**
 * Construye un bosque otoñal completo con solo 3 InstancedMesh (troncos + copas bicromáticas
 * en carmesí, rojo óxido, naranja quemado y ámbar mediante instanceColor) => 3 draw calls totales.
 * @param {Array<{x:number, y:number, z:number, scale:number, rotY:number, colorA:number, colorB:number}>} items
 */
export function createInstancedAutumnTrees(items) {
  const group = new THREE.Group();
  group.name = 'instancedAutumnTrees';
  const count = items.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.2, 7);
  trunkGeo.translate(0, 1.1, 0);

  // Capa principal de copa (centro + 2 lóbulos) y capa secundaria cálida (2 lóbulos)
  const primaryPuffs = [
    [0, 3.15, 0, 1.45],
    [-0.9, 2.55, 0.45, 1.05],
    [0.95, 2.65, -0.35, 1.1],
  ].map(([ox, oy, oz, r]) => {
    const g = new THREE.DodecahedronGeometry(r, 1);
    g.scale(1, 0.88, 1);
    g.translate(ox, oy, oz);
    return g;
  });

  const accentPuffs = [
    [0.2, 2.7, 0.85, 0.96],
    [-0.35, 2.8, -0.8, 0.96],
  ].map(([ox, oy, oz, r]) => {
    const g = new THREE.DodecahedronGeometry(r, 1);
    g.scale(1, 0.88, 1);
    g.translate(ox, oy, oz);
    return g;
  });

  const crownMainGeo = safeMergeGeometries(primaryPuffs);
  const crownAccentGeo = safeMergeGeometries(accentPuffs);
  primaryPuffs.forEach((g) => g.dispose());
  accentPuffs.forEach((g) => g.dispose());

  // Color blanco en el material base para que setColorAt tiña fielmente sin oscurecer
  const crownMatA = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
  const crownMatB = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, flatShading: true });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, SHARED.autumnTrunkMat, count);
  const mainMesh = new THREE.InstancedMesh(crownMainGeo, crownMatA, count);
  const accentMesh = new THREE.InstancedMesh(crownAccentGeo, crownMatB, count);

  const colA = new THREE.Color();
  const colB = new THREE.Color();

  items.forEach((it, i) => {
    _dummy.position.set(it.x, it.y, it.z);
    _dummy.rotation.set(0, it.rotY, 0);
    _dummy.scale.setScalar(it.scale);
    _dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, _dummy.matrix);
    mainMesh.setMatrixAt(i, _dummy.matrix);
    accentMesh.setMatrixAt(i, _dummy.matrix);

    colA.setHex(it.colorA);
    colB.setHex(it.colorB);
    mainMesh.setColorAt(i, colA);
    accentMesh.setColorAt(i, colB);
  });

  [trunkMesh, mainMesh, accentMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  return enableShadows(group);
}

/**
 * Construye los faroles temáticos de un bioma usando únicamente 2 InstancedMesh (postes + globos).
 */
export function createInstancedLampPosts(coords, glowColor = 0xffb347) {
  const group = new THREE.Group();
  const count = coords.length;
  if (count === 0) return group;

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 2.6, 7);
  poleGeo.translate(0, 1.3, 0);

  const globeGeo = new THREE.SphereGeometry(0.24, 10, 10);
  globeGeo.translate(0, 2.75, 0);

  const globeMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });

  const poles = new THREE.InstancedMesh(poleGeo, SHARED.lampPoleMat, count);
  const globes = new THREE.InstancedMesh(globeGeo, globeMat, count);

  coords.forEach(([x, y, z], i) => {
    _dummy.position.set(x, y, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poles.setMatrixAt(i, _dummy.matrix);
    globes.setMatrixAt(i, _dummy.matrix);
  });

  poles.instanceMatrix.needsUpdate = true;
  globes.instanceMatrix.needsUpdate = true;
  poles.castShadow = true;
  poles.computeBoundingSphere();
  globes.computeBoundingSphere();
  group.add(poles, globes);
  return group;
}

/**
 * Construye una palmera desértica/tropical optimizada (tronco fusionado en 1 malla + corona animable).
 */
export function createPalmTree(palmAlphaMap, scale = 1.0) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8f6239, roughness: 0.92 });

  const trunkParts = [];
  let cx = 0;
  let cy = 0;
  const segments = 6;
  for (let i = 0; i < segments; i++) {
    const rBot = 0.26 - i * 0.022;
    const rTop = 0.24 - i * 0.022;
    const segH = 0.92;
    const lean = i * 0.08;
    const g = new THREE.CylinderGeometry(rTop, rBot, segH, 7);
    g.rotateZ(-lean);
    g.translate(cx, cy + segH * 0.48, 0);
    trunkParts.push(g);
    cx += Math.sin(lean) * segH * 0.82;
    cy += Math.cos(lean) * segH * 0.88;
  }
  const mergedTrunk = safeMergeGeometries(trunkParts);
  trunkParts.forEach((g) => g.dispose());
  group.add(new THREE.Mesh(mergedTrunk, trunkMat));

  // Corona fusionada en 1 malla de hojas para ahorrar 6 draw calls por palmera
  const crown = new THREE.Group();
  crown.position.set(cx, cy, 0);

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x3b8c3b,
    roughness: 0.78,
    alphaMap: palmAlphaMap,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });

  const baseFrond = new THREE.PlaneGeometry(1.45, 3.1, 2, 5);
  const pos = baseFrond.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + 1.55) / 3.1;
    pos.setZ(i, -t * t * 1.15);
  }
  baseFrond.translate(0, 1.4, 0);
  baseFrond.computeVertexNormals();

  const frondGeos = [];
  for (let i = 0; i < 7; i++) {
    const fg = baseFrond.clone();
    fg.rotateX(0.82 + (i % 2) * 0.18);
    fg.rotateY((i / 7) * Math.PI * 2);
    frondGeos.push(fg);
  }
  baseFrond.dispose();
  const mergedFronds = safeMergeGeometries(frondGeos);
  frondGeos.forEach((g) => g.dispose());
  crown.add(new THREE.Mesh(mergedFronds, frondMat));

  // Racimo de cocos en 1 malla fusionada
  const cocoParts = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const cg = new THREE.SphereGeometry(0.18, 6, 6);
    cg.translate(Math.cos(a) * 0.25, -0.15, Math.sin(a) * 0.25);
    return cg;
  });
  const cocoMesh = new THREE.Mesh(
    safeMergeGeometries(cocoParts),
    new THREE.MeshStandardMaterial({ color: 0x5d391c, roughness: 0.85 })
  );
  cocoParts.forEach((g) => g.dispose());
  crown.add(cocoMesh);

  group.add(crown);
  group.userData.swayTarget = crown;
  group.scale.setScalar(scale);
  return enableShadows(group);
}

/** Construye una cabaña con tejado a dos aguas (ventanas fusionadas para minimizar draw calls) */
export function createGabledCottage({
  wallMap,
  roofMap,
  wallColor = 0xffffff,
  roofColor = 0xa83e24,
  trimColor = 0x4f321c,
  snowRoof = false,
  scale = 1.0,
}) {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap || null,
    color: wallColor,
    roughness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofMap || null,
    color: snowRoof ? 0xf2f8fd : roofColor,
    roughness: snowRoof ? 0.82 : 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.85 });

  // Cuerpo principal
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 3.0), wallMat);
  body.position.y = 1.25;
  group.add(body);

  // Tejado prismático triangular (ExtrudeGeometry)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.25, 0);
  roofShape.lineTo(0, 1.75);
  roofShape.lineTo(2.25, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 3.5,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 2.42, -1.75);
  group.add(new THREE.Mesh(roofGeo, roofMat));

  // Chimenea + puerta combinadas en 1 malla de carpintería/piedra
  const chimneyGeo = new THREE.BoxGeometry(0.55, 1.5, 0.55);
  chimneyGeo.translate(1.05, 3.5, -0.5);
  const doorGeo = new THREE.BoxGeometry(0.75, 1.4, 0.14);
  doorGeo.translate(0, 0.7, 1.52);
  const trimMesh = new THREE.Mesh(safeMergeGeometries([chimneyGeo, doorGeo]), trimMat);
  chimneyGeo.dispose();
  doorGeo.dispose();
  group.add(trimMesh);

  // 4 ventanas emisivas combinadas en 1 sola malla
  const winGeos = [
    [-1.15, 1.35, 1.52],
    [1.15, 1.35, 1.52],
    [-1.15, 1.35, -1.52],
    [1.15, 1.35, -1.52],
  ].map(([wx, wy, wz]) => {
    const g = new THREE.BoxGeometry(0.65, 0.65, 0.12);
    g.translate(wx, wy, wz);
    return g;
  });
  group.add(new THREE.Mesh(safeMergeGeometries(winGeos), SHARED.windowGlowMat));
  winGeos.forEach((g) => g.dispose());

  // Guardar coordenada local de la boca de la chimenea para el sistema de humo
  group.userData.chimneyTopLocal = new THREE.Vector3(1.05, 4.35, -0.5);
  group.scale.setScalar(scale);
  return enableShadows(group);
}

/**
 * Crea un sistema ligero de partículas ascendentes (humo de chimeneas o vapor de cascada)
 * usando THREE.Points en coordenadas de mundo (1 draw call para todos los emisores de un bioma).
 */
export function createRisingPuffSystem(origins, particleTex, {
  particlesPerOrigin = 10,
  color = 0xe8f0f6,
  size = 1.65,
  maxRise = 4.2,
  speed = 0.85,
  spread = 0.65,
  opacity = 0.42,
} = {}) {
  const total = origins.length * particlesPerOrigin;
  const positions = new Float32Array(total * 3);
  const ages = new Float32Array(total);
  const originIndices = new Uint16Array(total);

  for (let o = 0; o < origins.length; o++) {
    for (let k = 0; k < particlesPerOrigin; k++) {
      const idx = o * particlesPerOrigin + k;
      originIndices[idx] = o;
      ages[idx] = k / particlesPerOrigin;
      const orig = origins[o];
      positions[idx * 3] = orig.x;
      positions[idx * 3 + 1] = orig.y + ages[idx] * maxRise;
      positions[idx * 3 + 2] = orig.z;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    size,
    map: particleTex,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);

  return {
    points,
    update(delta, elapsed) {
      const pos = geo.attributes.position;
      for (let i = 0; i < total; i++) {
        ages[i] = (ages[i] + (delta * speed) / maxRise) % 1;
        const t = ages[i];
        const orig = origins[originIndices[i]];
        const driftX = Math.sin(elapsed * 1.1 + i * 1.7) * spread * t;
        const driftZ = Math.cos(elapsed * 0.9 + i * 1.3) * spread * t;
        pos.setXYZ(i, orig.x + driftX, orig.y + t * maxRise, orig.z + driftZ);
      }
      pos.needsUpdate = true;
    },
  };
}
