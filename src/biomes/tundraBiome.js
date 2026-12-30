import * as THREE from 'three';
import { getTundraHeight, createSeededRandom } from '../utils/mathNoise.js';
import {
  createSectorTerrainGeometry,
  createInstancedSnowyPines,
  createInstancedLampPosts,
  createGabledCottage,
  createRisingPuffSystem,
  safeMergeGeometries,
  enableShadows,
  tagInteractive,
} from '../utils/geometryHelpers.js';

const TUNDRA_METADATA = {
  biomeId: 'tundra',
  tag: 'BIOMA 1 • NOROESTE (−X, −Z)',
  title: 'Distrito Tundra Helada',
  description:
    'Ecosistema polar separado por los muros criogénicos. Combina colinas nevadas, lago congelado reflectante, iglú, refugio ártico translúcido, cabañas con chimeneas humeantes, bosque instanciado de pinos nevados y témpanos.',
  climate: '−18 °C • Ventisca ligera y nevada constante',
  geometries: 'BufferGeometry desplazada, SphereGeometry, InstancedMesh (pinos/faroles) e IcosahedronGeometry',
  materials: 'MeshStandardMaterial (nieve PBR), MeshPhysicalMaterial (hielo clearcoat 0.90) y humo en Points',
  cameraPreset: 'tundra',
};

const LANDMARKS = {
  igloo: {
    ...TUNDRA_METADATA,
    landmarkId: 'tundra_igloo',
    tag: 'HITO • TUNDRA HELADA',
    title: 'Iglú Geodésico Ártico',
    description: 'Domo de bloques de hielo compacto con túnel de acceso térmico e iluminación cálida interior que resiste las ventiscas del cuadrante polar.',
    geometries: 'SphereGeometry semiesférica + CylinderGeometry en arco + CircleGeometry emisiva',
  },
  lake: {
    ...TUNDRA_METADATA,
    landmarkId: 'tundra_lake',
    tag: 'HITO • TUNDRA HELADA',
    title: 'Lago Congelado Cristalino',
    description: 'Superficie lacustre helada con textura de grietas internas, alta reflectividad especular y cristales de escarcha en la orilla.',
    materials: 'MeshPhysicalMaterial (roughness 0.10, clearcoat 0.95, normalMap de grietas)',
  },
  shelter: {
    ...TUNDRA_METADATA,
    landmarkId: 'tundra_shelter',
    tag: 'HITO • TUNDRA HELADA',
    title: 'Invernadero y Antena Polar',
    description: 'Refugio geodésico translúcido con costillas metálicas y baliza meteorológica que monitorea la temperatura del sector.',
    geometries: 'CylinderGeometry translúcida + TorusGeometry fusionadas + mástil de baliza emisiva',
  },
};

function createIgloo(iceMap) {
  const group = new THREE.Group();
  const blockMat = new THREE.MeshStandardMaterial({
    map: iceMap,
    color: 0xeaf6ff,
    roughness: 0.42,
    metalness: 0.05,
  });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    blockMat
  );
  group.add(dome);

  const tunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 2.2, 14, 1, false, 0, Math.PI),
    blockMat
  );
  tunnel.rotation.z = Math.PI / 2;
  tunnel.rotation.y = Math.PI / 2;
  tunnel.position.set(0, 0.05, 2.95);
  group.add(tunnel);

  const glowDoor = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 14, 0, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffae42,
      emissiveIntensity: 1.4,
      side: THREE.DoubleSide,
    })
  );
  glowDoor.position.set(0, 0.05, 3.8);
  group.add(glowDoor);

  tagInteractive(group, LANDMARKS.igloo, true);
  return enableShadows(group);
}

function createArcticShelter() {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeeff,
    roughness: 0.2,
    metalness: 0.1,
    transmission: 0.35,
    transparent: true,
    opacity: 0.84,
    clearcoat: 0.75,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.65,
    roughness: 0.35,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 5.4, 16, 1, false, 0, Math.PI),
    shellMat
  );
  body.rotation.z = Math.PI / 2;
  group.add(body);

  // Fusionar las 5 costillas metálicas y la base en 1 sola malla
  const frameGeos = [];
  for (let i = -2; i <= 2; i++) {
    const r = new THREE.TorusGeometry(2.24, 0.1, 8, 20, Math.PI);
    r.rotateY(Math.PI / 2);
    r.translate(i * 1.25, 0, 0);
    frameGeos.push(r);
  }
  const baseGeo = new THREE.BoxGeometry(5.6, 0.35, 4.6);
  baseGeo.translate(0, 0.15, 0);
  frameGeos.push(baseGeo);

  // Antena meteorológica polar junto al refugio
  const mastGeo = new THREE.CylinderGeometry(0.06, 0.1, 4.6, 8);
  mastGeo.translate(3.1, 2.3, -1.6);
  frameGeos.push(mastGeo);
  group.add(new THREE.Mesh(safeMergeGeometries(frameGeos), ribMat));
  frameGeos.forEach((g) => g.dispose());

  // Baliza parpadeante en la cima de la antena + brillo interior
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), beaconMat);
  beacon.position.set(3.1, 4.7, -1.6);
  group.add(beacon);

  const innerGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.1, 2.6),
    new THREE.MeshStandardMaterial({
      color: 0xdff5ff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.0,
    })
  );
  innerGlow.position.y = 0.8;
  group.add(innerGlow);

  tagInteractive(group, LANDMARKS.shelter, true);
  enableShadows(group);
  return { group, beaconMat };
}

function createIcebergCluster(iceNormal) {
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ce2ff,
    emissive: 0x164e63,
    emissiveIntensity: 0.18,
    normalMap: iceNormal,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.92,
    flatShading: true,
  });

  const peaks = [
    { pos: [0, 2.1, 0], s: [2.4, 4.6, 2.1], ry: 0.3 },
    { pos: [-2.1, 1.3, 1.0], s: [1.7, 2.9, 1.6], ry: 1.1 },
    { pos: [1.9, 1.1, -0.8], s: [1.5, 2.5, 1.4], ry: 2.2 },
    { pos: [0.6, 0.8, 1.8], s: [1.2, 1.8, 1.3], ry: 0.8 },
  ];

  // Fusionar todos los cristales del témpano en 1 malla (1 draw call)
  const shardGeos = peaks.map((p) => {
    const g = new THREE.IcosahedronGeometry(1.0, 0);
    g.rotateY(p.ry);
    g.scale(p.s[0], p.s[1], p.s[2]);
    g.translate(p.pos[0], p.pos[1], p.pos[2]);
    return g;
  });
  const merged = safeMergeGeometries(shardGeos);
  shardGeos.forEach((g) => g.dispose());

  const mesh = new THREE.Mesh(merged, crystalMat);
  return enableShadows(mesh);
}

/**
 * Construye el Bioma 1: Distrito Tundra Helada (cuadrante NW: -X, -Z).
 */
export function createTundraBiome(textures) {
  const group = new THREE.Group();
  group.name = 'tundraBiomeGroup';

  // 1. Terreno nevado ondulado
  const terrainGeo = createSectorTerrainGeometry({
    startAngle: Math.PI,
    endAngle: Math.PI * 1.5,
    heightFn: getTundraHeight,
  });
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: textures.tundra.snowMap,
      normalMap: textures.tundra.snowNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xf4faff,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Lago congelado translúcido + cristales de escarcha en la orilla
  const frozenLake = new THREE.Mesh(
    new THREE.CircleGeometry(10.2, 36),
    new THREE.MeshPhysicalMaterial({
      map: textures.tundra.iceMap,
      normalMap: textures.tundra.iceNormal,
      normalScale: new THREE.Vector2(0.88, 0.88),
      color: 0x99dcff,
      roughness: 0.10,
      metalness: 0.10,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.93,
    })
  );
  frozenLake.rotation.x = -Math.PI / 2;
  frozenLake.rotation.z = 0.32;
  frozenLake.scale.set(1.0, 0.72, 1.0);
  frozenLake.position.set(-25, -0.06, -19);
  frozenLake.receiveShadow = true;
  tagInteractive(frozenLake, LANDMARKS.lake, true);
  group.add(frozenLake);

  // Cristales pequeños de hielo bordeando el lago (1 InstancedMesh)
  const rand = createSeededRandom(1107);
  const rimShardGeo = new THREE.IcosahedronGeometry(0.52, 0);
  const rimShardMat = new THREE.MeshPhysicalMaterial({
    color: 0xbce8ff,
    roughness: 0.15,
    clearcoat: 0.9,
    flatShading: true,
  });
  const rimCount = 12;
  const rimShards = new THREE.InstancedMesh(rimShardGeo, rimShardMat, rimCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2 + 0.25;
    const rx = -25 + Math.cos(a) * 9.8;
    const rz = -19 + Math.sin(a) * 7.2;
    dummy.position.set(rx, getTundraHeight(rx, rz) + 0.1, rz);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(0.7 + rand() * 0.7, 0.5 + rand() * 0.9, 0.7 + rand() * 0.6);
    dummy.updateMatrix();
    rimShards.setMatrixAt(i, dummy.matrix);
  }
  rimShards.instanceMatrix.needsUpdate = true;
  rimShards.computeBoundingSphere();
  enableShadows(rimShards);
  group.add(rimShards);

  // 3. Arquitectura ártica (iglú, refugio/antena y 2 cabañas con chimeneas humeantes)
  const arcticBuildingsGroup = new THREE.Group();
  arcticBuildingsGroup.name = 'arcticBuildingsGroup';

  const igloo = createIgloo(textures.tundra.iceMap);
  igloo.position.set(-20.5, getTundraHeight(-20.5, -29.5) - 0.1, -29.5);
  igloo.rotation.y = 0.55;
  arcticBuildingsGroup.add(igloo);

  const shelterObj = createArcticShelter();
  shelterObj.group.position.set(-11.5, getTundraHeight(-11.5, -26.5), -26.5);
  shelterObj.group.rotation.y = -0.35;
  arcticBuildingsGroup.add(shelterObj.group);

  const cabin1 = createGabledCottage({
    wallMap: textures.tundra.woodMap,
    wallColor: 0xe2eef8,
    snowRoof: true,
    trimColor: 0x45586c,
    scale: 1.05,
  });
  cabin1.position.set(-32.5, getTundraHeight(-32.5, -8.5), -8.5);
  cabin1.rotation.y = 0.45;
  arcticBuildingsGroup.add(cabin1);

  const cabin2 = createGabledCottage({
    wallMap: textures.tundra.woodMap,
    wallColor: 0xdcebf7,
    snowRoof: true,
    trimColor: 0x3b4f64,
    scale: 0.92,
  });
  cabin2.position.set(-10.5, getTundraHeight(-10.5, -16.5), -16.5);
  cabin2.rotation.y = -0.75;
  arcticBuildingsGroup.add(cabin2);
  group.add(arcticBuildingsGroup);

  // Humo cálido saliendo suavemente de las chimeneas de ambas cabañas
  arcticBuildingsGroup.updateMatrixWorld(true);
  const smokeOrigins = [cabin1, cabin2].map((cab) => {
    const v = cab.userData.chimneyTopLocal.clone();
    return cab.localToWorld(v);
  });
  const chimneySmoke = createRisingPuffSystem(smokeOrigins, textures.particles.snow, {
    particlesPerOrigin: 9,
    color: 0xeef6fc,
    size: 1.75,
    maxRise: 4.5,
    speed: 0.72,
    spread: 0.8,
    opacity: 0.36,
  });
  group.add(chimneySmoke.points);

  // 4. Témpanos cristalinos en el borde norte
  const iceberg1 = createIcebergCluster(textures.tundra.iceNormal);
  iceberg1.position.set(-10, getTundraHeight(-10, -43.5), -43.5);
  group.add(iceberg1);

  const iceberg2 = createIcebergCluster(textures.tundra.iceNormal);
  iceberg2.position.set(-20.5, getTundraHeight(-20.5, -42.5), -42.5);
  iceberg2.scale.setScalar(0.75);
  iceberg2.rotation.y = 1.4;
  group.add(iceberg2);

  // 5. Bosque de pinos nevados instanciados (3 draw calls en lugar de 126)
  const pineCoords = [
    [-43.5, -10.5], [-43.0, -17.5], [-40.5, -24.5], [-34.5, -31.5],
    [-27.5, -36.5], [-16.0, -34.5], [-31.0, -29.5], [-34.0, -16.0],
    [-16.5, -10.5], [-23.5, -9.5], [-28.0, -6.5], [-6.5, -21.5],
    [-6.5, -31.5], [-13.5, -32.0], [-44.5, -6.0], [-36.5, -27.5],
    [-31.5, -34.5], [-25.5, -40.5],
  ];

  const pineItems = [];
  pineCoords.forEach(([px, pz]) => {
    const r = Math.hypot(px, pz);
    if (r > 36.2 && r < 41.8) return;
    pineItems.push({
      x: px,
      y: getTundraHeight(px, pz) - 0.08,
      z: pz,
      scale: 0.78 + rand() * 0.55,
      rotY: rand() * Math.PI * 2,
    });
  });
  const snowyTreesGroup = createInstancedSnowyPines(pineItems);
  group.add(snowyTreesGroup);

  // 6. Faroles árticos instanciados (2 draw calls)
  const lampCoords = [[-16.5, -22.0], [-29.0, -12.0], [-14.5, -14.5]].map(([lx, lz]) => [
    lx,
    getTundraHeight(lx, lz),
    lz,
  ]);
  group.add(createInstancedLampPosts(lampCoords, 0x7dd3fc));

  // Etiquetar el resto del bioma sin sobrescribir los hitos ya etiquetados
  tagInteractive(group, TUNDRA_METADATA, false);

  return {
    group,
    update(delta, elapsed) {
      chimneySmoke.update(delta, elapsed);
      shelterObj.beaconMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 3.8) * 1.1;
    },
  };
}
