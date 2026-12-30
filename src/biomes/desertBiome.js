import * as THREE from 'three';
import { getDesertHeight, createSeededRandom } from '../utils/mathNoise.js';
import {
  createSectorTerrainGeometry,
  createPalmTree,
  createInstancedCacti,
  createInstancedLampPosts,
  safeMergeGeometries,
  enableShadows,
  tagInteractive,
} from '../utils/geometryHelpers.js';

const DESERT_METADATA = {
  biomeId: 'desert',
  tag: 'BIOMA 2 • NORESTE (+X, −Z)',
  title: 'Distrito Desierto Cálido',
  description:
    'Ecosistema árido de altas temperaturas con dunas moldeadas matemáticamente, ciudadela de adobe con toldos y cúpulas, pirámide escalonada, oasis turquesa con juncos y palmeras, cactus instanciados y polvo eólico.',
  climate: '+44 °C • Sol intenso y brisa seca con arena',
  geometries: 'BufferGeometry (dunas), BoxGeometry fusionada (pirámide), InstancedMesh (cactus/juncos/rocas)',
  materials: 'MeshStandardMaterial (arena/adobe PBR con normalMap), MeshPhysicalMaterial (agua turquesa del oasis)',
  cameraPreset: 'desert',
};

const LANDMARKS = {
  pyramid: {
    ...DESERT_METADATA,
    landmarkId: 'desert_pyramid',
    tag: 'HITO • DESIERTO CÁLIDO',
    title: 'Pirámide Escalonada Solar',
    description: 'Monumento escalonado de seis niveles en arenisca dorada con escalinata frontal y cúspide metálica dorada que refleja la luz del sol.',
    geometries: '6 BoxGeometry escalonadas fusionadas + ConeGeometry piramidal de remate dorado',
  },
  citadel: {
    ...DESERT_METADATA,
    landmarkId: 'desert_citadel',
    tag: 'HITO • DESIERTO CÁLIDO',
    title: 'Ciudadela de Adobe y Toldos',
    description: 'Conjunto arquitectónico desértico con muros de adobe erosionado, cúpulas térmicas, torre mirador y toldos textiles que brindan sombra.',
    materials: 'MeshStandardMaterial con mapas PBR de adobe (albedo + normalMap) y toldos en terracota/crema',
  },
  oasis: {
    ...DESERT_METADATA,
    landmarkId: 'desert_oasis',
    tag: 'HITO • DESIERTO CÁLIDO',
    title: 'Oasis Turquesa y Palmeral',
    description: 'Hondonada natural con espejo de agua turquesa animado mediante desplazamiento UV, rodeado de juncos verdes y palmeras curvas.',
    materials: 'MeshPhysicalMaterial (clearcoat 0.90, normalMap animado) y hojas con alphaMap',
  },
};

function createSteppedPyramid(sandstoneMap) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: sandstoneMap,
    color: 0xf4cf90,
    roughness: 0.85,
  });

  // Fusionar los 6 niveles + escalinata en 1 sola malla
  const blockGeos = [];
  const levels = 6;
  for (let i = 0; i < levels; i++) {
    const size = 8.4 - i * 1.15;
    const h = 0.82;
    const tier = new THREE.BoxGeometry(size, h, size);
    tier.translate(0, i * h + h / 2, 0);
    blockGeos.push(tier);
  }
  const stairs = new THREE.BoxGeometry(1.75, 4.6, 1.5);
  stairs.rotateX(-0.58);
  stairs.translate(0, 2.0, 2.95);
  blockGeos.push(stairs);

  group.add(new THREE.Mesh(safeMergeGeometries(blockGeos), mat));
  blockGeos.forEach((g) => g.dispose());

  // Remate dorado superior
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 1.35, 4),
    new THREE.MeshStandardMaterial({
      color: 0xf0be4f,
      emissive: 0x6b4a10,
      emissiveIntensity: 0.25,
      metalness: 0.6,
      roughness: 0.28,
    })
  );
  crown.rotation.y = Math.PI / 4;
  crown.position.y = levels * 0.82 + 0.65;
  group.add(crown);

  tagInteractive(group, LANDMARKS.pyramid, true);
  return enableShadows(group);
}

function createAdobeCitadel(adobeMap, adobeNormal) {
  const group = new THREE.Group();
  const adobeMat = new THREE.MeshStandardMaterial({
    map: adobeMap,
    normalMap: adobeNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xf3cc9c,
    roughness: 0.88,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xe5a95c,
    roughness: 0.65,
    metalness: 0.15,
  });
  const darkArchMat = new THREE.MeshStandardMaterial({
    color: 0x3b2314,
    emissive: 0xffa63a,
    emissiveIntensity: 0.8,
    roughness: 0.6,
  });

  // Fusionar cuerpos de adobe (salón, ala lateral y torre) en 1 malla
  const bodyGeos = [
    (() => { const g = new THREE.BoxGeometry(6.4, 3.6, 5.4); g.translate(0, 1.8, 0); return g; })(),
    (() => { const g = new THREE.BoxGeometry(3.8, 2.7, 3.8); g.translate(-4.3, 1.35, 0.6); return g; })(),
    (() => { const g = new THREE.BoxGeometry(2.2, 5.2, 2.2); g.translate(3.5, 2.6, -1.6); return g; })(),
  ];
  group.add(new THREE.Mesh(safeMergeGeometries(bodyGeos), adobeMat));
  bodyGeos.forEach((g) => g.dispose());

  // Fusionar las 3 cúpulas en 1 malla
  const domeGeos = [
    (() => { const g = new THREE.SphereGeometry(2.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55); g.translate(0, 3.55, 0); return g; })(),
    (() => { const g = new THREE.SphereGeometry(1.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); g.translate(-4.3, 2.65, 0.6); return g; })(),
    (() => { const g = new THREE.SphereGeometry(1.05, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); g.translate(3.5, 5.15, -1.6); return g; })(),
  ];
  group.add(new THREE.Mesh(safeMergeGeometries(domeGeos), domeMat));
  domeGeos.forEach((g) => g.dispose());

  // Portales/ventanas cálidas fusionadas
  const portalGeos = [
    [0, 1.15, 2.72, 1.1, 1.9],
    [-1.9, 2.1, 2.72, 0.65, 0.95],
    [1.9, 2.1, 2.72, 0.65, 0.95],
    [-4.3, 1.2, 2.52, 0.85, 1.4],
  ].map(([px, py, pz, pw, ph]) => {
    const g = new THREE.BoxGeometry(pw, ph, 0.14);
    g.translate(px, py, pz);
    return g;
  });
  group.add(new THREE.Mesh(safeMergeGeometries(portalGeos), darkArchMat));
  portalGeos.forEach((g) => g.dispose());

  // Toldos textiles estilo bazar desértico (terracota y crema) + postes de soporte
  const awningTerra = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.1, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xc24928, roughness: 0.9 })
  );
  awningTerra.position.set(0, 2.35, 3.35);
  awningTerra.rotation.x = 0.24;
  group.add(awningTerra);

  const awningCream = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.1, 1.45),
    new THREE.MeshStandardMaterial({ color: 0xf2dfc0, roughness: 0.9 })
  );
  awningCream.position.set(-4.3, 2.08, 3.05);
  awningCream.rotation.x = 0.24;
  group.add(awningCream);

  tagInteractive(group, LANDMARKS.citadel, true);
  return enableShadows(group);
}

function createAdobeHut(adobeMap) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: adobeMap, color: 0xf1c794, roughness: 0.9 });
  const body = new THREE.BoxGeometry(2.8, 2.0, 2.5);
  body.translate(0, 1.0, 0);
  const parapet = new THREE.BoxGeometry(3.0, 0.3, 2.7);
  parapet.translate(0, 2.08, 0);
  group.add(new THREE.Mesh(safeMergeGeometries([body, parapet]), mat));
  body.dispose();
  parapet.dispose();

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.2, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x4b2a16, emissive: 0xffa63a, emissiveIntensity: 0.65 })
  );
  door.position.set(0, 0.6, 1.26);
  group.add(door);

  return enableShadows(group);
}

/**
 * Construye el Bioma 2: Distrito Desierto Cálido (cuadrante NE: +X, -Z).
 */
export function createDesertBiome(textures) {
  const group = new THREE.Group();
  group.name = 'desertBiomeGroup';

  // 1. Terreno de dunas moldeadas
  const terrainGeo = createSectorTerrainGeometry({
    startAngle: Math.PI * 1.5,
    endAngle: Math.PI * 2.0,
    heightFn: getDesertHeight,
  });
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: textures.desert.sandMap,
      normalMap: textures.desert.sandNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xf7d794,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Oasis central turquesa + orilla vegetal + juncos instanciados
  const oasisWaterNormal = textures.jungle.waterNormal.clone();
  oasisWaterNormal.needsUpdate = true;
  oasisWaterNormal.repeat.set(2.5, 2.5);

  const oasisMesh = new THREE.Mesh(
    new THREE.CircleGeometry(6.9, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0x1fc7d8,
      emissive: 0x0a5e6b,
      emissiveIntensity: 0.28,
      normalMap: oasisWaterNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 0.92,
      transparent: true,
      opacity: 0.92,
    })
  );
  oasisMesh.rotation.x = -Math.PI / 2;
  oasisMesh.rotation.z = -0.2;
  oasisMesh.scale.set(1.05, 0.72, 1.0);
  oasisMesh.position.set(25.5, -0.10, -12.2);
  oasisMesh.receiveShadow = true;
  tagInteractive(oasisMesh, LANDMARKS.oasis, true);
  group.add(oasisMesh);

  const shoreRing = new THREE.Mesh(
    new THREE.RingGeometry(6.1, 7.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x6b9e4b, roughness: 0.88 })
  );
  shoreRing.rotation.x = -Math.PI / 2;
  shoreRing.scale.set(1.05, 0.72, 1.0);
  shoreRing.position.set(25.5, -0.14, -12.2);
  group.add(shoreRing);

  // Juncos verdes en la orilla del oasis (1 InstancedMesh)
  const rand = createSeededRandom(2204);
  const reedGeo = new THREE.ConeGeometry(0.11, 1.15, 5);
  reedGeo.translate(0, 0.55, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4b8f38, roughness: 0.85 });
  const reedCount = 42;
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < reedCount; i++) {
    const a = (i / reedCount) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const radScale = 0.92 + rand() * 0.18;
    const rx = 25.5 + Math.cos(a) * 6.9 * radScale;
    const rz = -12.2 + Math.sin(a) * 5.0 * radScale;
    dummy.position.set(rx, getDesertHeight(rx, rz) - 0.05, rz);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI, (rand() - 0.5) * 0.3);
    dummy.scale.setScalar(0.75 + rand() * 0.65);
    dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix);
  }
  reeds.instanceMatrix.needsUpdate = true;
  reeds.computeBoundingSphere();
  enableShadows(reeds, true, false);
  tagInteractive(reeds, LANDMARKS.oasis, true);
  group.add(reeds);

  // Rocas areniscas dispersas sobre las dunas (1 InstancedMesh)
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.desert.sandstoneMap,
    color: 0xd9a15b,
    roughness: 0.92,
    flatShading: true,
  });
  const duneRocksCoords = [
    [16.0, -34.5], [32.0, -28.0], [18.5, -18.5], [35.0, -10.5],
    [12.0, -10.0], [8.5, -30.5], [43.5, -11.5], [22.0, -43.5],
    [34.0, -22.0], [14.5, -21.0],
  ];
  const duneRocks = new THREE.InstancedMesh(rockGeo, rockMat, duneRocksCoords.length);
  duneRocksCoords.forEach(([rx, rz], i) => {
    dummy.position.set(rx, getDesertHeight(rx, rz) + 0.15, rz);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(1.1 + rand() * 0.7, 0.55 + rand() * 0.35, 0.9 + rand() * 0.6);
    dummy.updateMatrix();
    duneRocks.setMatrixAt(i, dummy.matrix);
  });
  duneRocks.instanceMatrix.needsUpdate = true;
  duneRocks.computeBoundingSphere();
  enableShadows(duneRocks);
  group.add(duneRocks);

  // 3. Arquitectura desértica (Ciudadela con toldos, Pirámide y viviendas)
  const desertBuildingsGroup = new THREE.Group();
  desertBuildingsGroup.name = 'desertBuildingsGroup';

  const citadel = createAdobeCitadel(textures.desert.adobeMap, textures.desert.adobeNormal);
  citadel.position.set(13.5, getDesertHeight(13.5, -27.5) - 0.1, -27.5);
  citadel.rotation.y = -0.35;
  desertBuildingsGroup.add(citadel);

  const pyramid = createSteppedPyramid(textures.desert.sandstoneMap);
  pyramid.position.set(26.5, getDesertHeight(26.5, -24.0) - 0.15, -24.0);
  pyramid.rotation.y = -0.45;
  desertBuildingsGroup.add(pyramid);

  const hut1 = createAdobeHut(textures.desert.adobeMap);
  hut1.position.set(10.5, getDesertHeight(10.5, -16.0), -16.0);
  hut1.rotation.y = 0.6;
  desertBuildingsGroup.add(hut1);

  const hut2 = createAdobeHut(textures.desert.adobeMap);
  hut2.position.set(42.5, getDesertHeight(42.5, -17.0), -17.0);
  hut2.rotation.y = -0.8;
  hut2.scale.setScalar(0.85);
  desertBuildingsGroup.add(hut2);
  group.add(desertBuildingsGroup);

  // 4. Palmeras alrededor del oasis y cactus instanciados (1 draw call para todos los cactus)
  const palmAndCactiGroup = new THREE.Group();
  palmAndCactiGroup.name = 'palmAndCactiGroup';
  const swayCrowns = [];

  const palmCoords = [
    [18.8, -14.2], [20.5, -8.0], [29.8, -7.8], [32.2, -13.4],
    [26.2, -17.4], [22.2, -17.2], [31.5, -10.5],
  ];
  palmCoords.forEach(([px, pz], idx) => {
    const sc = 0.85 + rand() * 0.35;
    const palm = createPalmTree(textures.desert.palmAlpha, sc);
    palm.position.set(px, getDesertHeight(px, pz) - 0.12, pz);
    palm.rotation.y = Math.atan2(px - 25.5, pz + 12.2) + (rand() - 0.5) * 0.8;
    tagInteractive(palm, LANDMARKS.oasis, true);
    palmAndCactiGroup.add(palm);
    if (palm.userData.swayTarget) {
      swayCrowns.push({ obj: palm.userData.swayTarget, phase: idx * 1.1 });
    }
  });

  const cactusCoords = [
    [35.5, -6.5], [43.5, -7.5], [42.0, -12.5], [34.5, -16.5],
    [14.5, -8.5], [7.5, -24.5], [7.5, -34.0], [20.5, -34.5],
    [32.5, -30.5], [16.5, -42.5], [27.5, -36.0], [44.0, -22.0],
  ];
  const cactusItems = [];
  cactusCoords.forEach(([cx, cz]) => {
    const r = Math.hypot(cx, cz);
    if (r > 36.2 && r < 41.8) return;
    cactusItems.push({
      x: cx,
      y: getDesertHeight(cx, cz) - 0.08,
      z: cz,
      scale: 0.75 + rand() * 0.45,
      rotY: rand() * Math.PI * 2,
    });
  });
  palmAndCactiGroup.add(createInstancedCacti(cactusItems));
  group.add(palmAndCactiGroup);

  // 5. Faroles cálidos instanciados (2 draw calls)
  const lampCoords = [[17.5, -22.0], [21.0, -11.5], [29.5, -18.5]].map(([lx, lz]) => [
    lx,
    getDesertHeight(lx, lz),
    lz,
  ]);
  group.add(createInstancedLampPosts(lampCoords, 0xffb84d));

  tagInteractive(group, DESERT_METADATA, false);

  return {
    group,
    animatedTextures: [oasisWaterNormal],
    update(delta, elapsed) {
      swayCrowns.forEach(({ obj, phase }) => {
        obj.rotation.z = Math.sin(elapsed * 1.55 + phase) * 0.045;
      });
    },
  };
}
