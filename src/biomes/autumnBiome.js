import * as THREE from 'three';
import { getAutumnHeight, createSeededRandom } from '../utils/mathNoise.js';
import {
  createSectorTerrainGeometry,
  createInstancedAutumnTrees,
  createInstancedLampPosts,
  createGabledCottage,
  createRisingPuffSystem,
  safeMergeGeometries,
  enableShadows,
  tagInteractive,
} from '../utils/geometryHelpers.js';

const AUTUMN_METADATA = {
  biomeId: 'autumn',
  tag: 'BIOMA 4 • SURESTE (+X, +Z)',
  title: 'Distrito Valle Seco Otoñal',
  description:
    'Paisaje seco y templado de atmósfera otoñal cálida. Combina suelos ocres con hojarasca, sendero empedrado con bancas y cercas rústicas, cabañas con chimeneas humeantes, bosque instanciado de arces y molino de viento animado.',
  climate: '+16 °C • Brisa seca otoñal y caída de hojas',
  geometries: 'BufferGeometry (sendero), InstancedMesh (arces/faroles/bancas), molino jerárquico con bladesPivotGroup',
  materials: 'MeshStandardMaterial con mapas PBR de suelo seco, adoquines, ladrillo envejecido, madera de roble y tejas',
  cameraPreset: 'autumn',
};

const LANDMARKS = {
  windmill: {
    ...AUTUMN_METADATA,
    landmarkId: 'autumn_windmill',
    tag: 'HITO • VALLE OTOÑAL',
    title: 'Molino de Viento Otoñal',
    description: 'Estructura tradicional de ladrillo y roble cuya jerarquía padre-hijo (windmillGroup → bladesPivotGroup) permite girar sus 4 aspas de celosía alrededor de su eje Z local.',
    geometries: 'CylinderGeometry troncocónica + ConeGeometry + 4 aspas fusionadas en pivote rotatorio',
  },
  village: {
    ...AUTUMN_METADATA,
    landmarkId: 'autumn_village',
    tag: 'HITO • VALLE OTOÑAL',
    title: 'Aldea y Sendero Empedrado',
    description: 'Cabañas acogedoras de ladrillo con tejados a dos aguas, chimeneas con humo animado, cercas de madera y bancas junto al camino de adoquines.',
    materials: 'Mapas PBR de ladrillo, tejas rojizas, adoquines y ventanas cálidas emisivas con Bloom',
  },
};

/** Construye el molino tradicional con aspas fusionadas en 1 malla dentro de bladesPivotGroup */
function createWindmill(brickMap, oakMap, shingleMap) {
  const windmillGroup = new THREE.Group();
  windmillGroup.name = 'windmillGroup';

  const baseMat = new THREE.MeshStandardMaterial({ map: brickMap, color: 0xe6cbb2, roughness: 0.9 });
  const towerMat = new THREE.MeshStandardMaterial({ map: oakMap, color: 0xd9a87a, roughness: 0.86 });
  const roofMat = new THREE.MeshStandardMaterial({ map: shingleMap, color: 0xb64526, roughness: 0.8 });
  const sailFrameMat = new THREE.MeshStandardMaterial({ color: 0x5d371d, roughness: 0.85 });
  const sailClothMat = new THREE.MeshStandardMaterial({ color: 0xf4e4c4, roughness: 0.88, side: THREE.DoubleSide });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 1.4, 12), baseMat);
  plinth.position.y = 0.7;
  windmillGroup.add(plinth);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.25, 6.2, 12), towerMat);
  tower.position.y = 4.4;
  windmillGroup.add(tower);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.35, 12), roofMat);
  roof.position.y = 8.6;
  windmillGroup.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.2), sailFrameMat);
  door.position.set(0, 0.95, 2.42);
  windmillGroup.add(door);

  const win = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.75, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffdf8e, emissive: 0xffa633, emissiveIntensity: 1.3 })
  );
  win.position.set(0, 4.3, 1.88);
  windmillGroup.add(win);

  // Subgrupo pivote para las 4 aspas (fusionadas en 2 mallas: armazón + telas)
  const bladesPivotGroup = new THREE.Group();
  bladesPivotGroup.name = 'bladesPivotGroup';
  bladesPivotGroup.position.set(0, 6.85, 1.72);

  const frameGeos = [];
  const clothGeos = [];
  const axle = new THREE.CylinderGeometry(0.32, 0.32, 0.75, 10);
  axle.rotateX(Math.PI / 2);
  frameGeos.push(axle);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const spar = new THREE.BoxGeometry(0.18, 4.35, 0.14);
    spar.translate(0, 2.15, 0);
    spar.rotateZ(ang);
    frameGeos.push(spar);

    const cloth = new THREE.BoxGeometry(1.05, 3.25, 0.05);
    cloth.translate(0.55, 2.45, 0.05);
    cloth.rotateZ(ang);
    clothGeos.push(cloth);

    for (let k = 0; k < 4; k++) {
      const bar = new THREE.BoxGeometry(1.1, 0.08, 0.1);
      bar.translate(0.55, 1.15 + k * 0.85, 0.07);
      bar.rotateZ(ang);
      frameGeos.push(bar);
    }
  }

  bladesPivotGroup.add(new THREE.Mesh(safeMergeGeometries(frameGeos), sailFrameMat));
  bladesPivotGroup.add(new THREE.Mesh(safeMergeGeometries(clothGeos), sailClothMat));
  frameGeos.forEach((g) => g.dispose());
  clothGeos.forEach((g) => g.dispose());

  windmillGroup.add(bladesPivotGroup);
  tagInteractive(windmillGroup, LANDMARKS.windmill, true);
  enableShadows(windmillGroup);

  return { windmillGroup, bladesPivotGroup };
}

/** Construye cercas rústicas de madera y bancas a lo largo del sendero empedrado (1 malla fusionada) */
function createRusticProps(oakMap) {
  const mat = new THREE.MeshStandardMaterial({ map: oakMap, color: 0x9b6438, roughness: 0.9 });
  const propGeos = [];
  const dummy = new THREE.Object3D();

  // Tramos de cerca de madera junto a las cabañas y el molino
  const fences = [
    { x: 26.8, z: 11.2, ry: 0.35, len: 4.5 },
    { x: 16.0, z: 18.2, ry: -0.45, len: 3.8 },
    { x: 15.2, z: 25.0, ry: 0.65, len: 3.8 },
    { x: 28.0, z: 26.0, ry: -0.25, len: 4.2 },
  ];

  fences.forEach((f) => {
    const baseY = getAutumnHeight(f.x, f.z);
    dummy.position.set(f.x, baseY, f.z);
    dummy.rotation.set(0, f.ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();

    // 3 postes + 2 travesaños horizontales
    [-f.len / 2, 0, f.len / 2].forEach((px) => {
      const post = new THREE.BoxGeometry(0.16, 1.0, 0.16);
      post.translate(px, 0.5, 0);
      post.applyMatrix4(dummy.matrix);
      propGeos.push(post);
    });
    [0.36, 0.76].forEach((ry) => {
      const rail = new THREE.BoxGeometry(f.len, 0.12, 0.08);
      rail.translate(0, ry, 0);
      rail.applyMatrix4(dummy.matrix);
      propGeos.push(rail);
    });
  });

  // 3 bancas de madera mirando hacia el sendero empedrado
  const benches = [
    { x: 13.8, z: 15.8, ry: 1.05 },
    { x: 21.8, z: 23.0, ry: -1.25 },
    { x: 17.5, z: 32.5, ry: 0.85 },
  ];

  benches.forEach((b) => {
    const by = getAutumnHeight(b.x, b.z);
    dummy.position.set(b.x, by, b.z);
    dummy.rotation.set(0, b.ry, 0);
    dummy.updateMatrix();

    const seat = new THREE.BoxGeometry(1.5, 0.12, 0.52);
    seat.translate(0, 0.52, 0);
    seat.applyMatrix4(dummy.matrix);
    propGeos.push(seat);

    const back = new THREE.BoxGeometry(1.5, 0.45, 0.1);
    back.translate(0, 0.82, -0.22);
    back.applyMatrix4(dummy.matrix);
    propGeos.push(back);

    [-0.58, 0.58].forEach((lx) => {
      const leg = new THREE.BoxGeometry(0.12, 0.5, 0.46);
      leg.translate(lx, 0.25, 0);
      leg.applyMatrix4(dummy.matrix);
      propGeos.push(leg);
    });
  });

  const mesh = new THREE.Mesh(safeMergeGeometries(propGeos), mat);
  propGeos.forEach((g) => g.dispose());
  return enableShadows(mesh);
}

function createCobblePath(cobbleMap) {
  const steps = 64;
  const positions = [];
  const uvs = [];
  const indices = [];

  const getPathPt = (t) => ({
    x: 9.2 + 15.5 * t + 4.4 * Math.sin(t * Math.PI * 1.75),
    z: 9.2 + 35.5 * t,
  });

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = getPathPt(t);
    const pNext = getPathPt(Math.min(1, t + 0.015));
    const dx = pNext.x - p.x;
    const dz = pNext.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = 1.65;

    const lx = p.x - nx * hw;
    const lz = p.z - nz * hw;
    const rx = p.x + nx * hw;
    const rz = p.z + nz * hw;
    const yc = Math.max(getAutumnHeight(p.x, p.z), getAutumnHeight(lx, lz), getAutumnHeight(rx, rz)) + 0.14;

    positions.push(lx, yc, lz);
    positions.push(rx, yc, rz);
    uvs.push(0, t * 7.5);
    uvs.push(1, t * 7.5);

    if (i < steps) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: cobbleMap,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Construye el Bioma 4: Distrito Valle Seco Otoñal (cuadrante SE: +X, +Z).
 */
export function createAutumnBiome(textures) {
  const group = new THREE.Group();
  group.name = 'autumnBiomeGroup';

  // 1. Terreno seco otoñal
  const terrainGeo = createSectorTerrainGeometry({
    startAngle: 0,
    endAngle: Math.PI * 0.5,
    heightFn: getAutumnHeight,
  });
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: textures.autumn.soilMap,
      normalMap: textures.autumn.soilNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0xf4d29a,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Sendero empedrado + cercas rústicas y bancas
  const pathGroup = new THREE.Group();
  pathGroup.add(createCobblePath(textures.autumn.cobbleMap));
  pathGroup.add(createRusticProps(textures.autumn.oakMap));
  tagInteractive(pathGroup, LANDMARKS.village, true);
  group.add(pathGroup);

  // 3. Molino de viento animado en (+32, +13)
  const { windmillGroup, bladesPivotGroup } = createWindmill(
    textures.autumn.brickMap,
    textures.autumn.oakMap,
    textures.autumn.shingleMap
  );
  windmillGroup.position.set(32, getAutumnHeight(32, 13) - 0.1, 13);
  windmillGroup.rotation.y = -0.65;
  group.add(windmillGroup);

  // 4. Cabañas acogedoras + humo cálido en las chimeneas
  const autumnHousesGroup = new THREE.Group();
  autumnHousesGroup.name = 'autumnHousesGroup';

  const cottageConfigs = [
    { x: 19.5, z: 14.5, ry: -0.55, scale: 1.05, roofColor: 0xb84626 },
    { x: 11.2, z: 27.5, ry: 0.42, scale: 1.12, roofColor: 0xa43422 },
    { x: 24.5, z: 29.0, ry: -0.88, scale: 0.98, roofColor: 0xc45824 },
  ];

  const cottages = [];
  cottageConfigs.forEach((c) => {
    const cottage = createGabledCottage({
      wallMap: textures.autumn.brickMap,
      roofMap: textures.autumn.shingleMap,
      wallColor: 0xffe8d2,
      roofColor: c.roofColor,
      trimColor: 0x5c371c,
      snowRoof: false,
      scale: c.scale,
    });
    cottage.position.set(c.x, getAutumnHeight(c.x, c.z) - 0.08, c.z);
    cottage.rotation.y = c.ry;
    autumnHousesGroup.add(cottage);
    cottages.push(cottage);
  });
  tagInteractive(autumnHousesGroup, LANDMARKS.village, true);
  group.add(autumnHousesGroup);

  autumnHousesGroup.updateMatrixWorld(true);
  const smokeOrigins = cottages.map((cab) => cab.localToWorld(cab.userData.chimneyTopLocal.clone()));
  const chimneySmoke = createRisingPuffSystem(smokeOrigins, textures.particles.snow, {
    particlesPerOrigin: 8,
    color: 0xf5e8da,
    size: 1.65,
    maxRise: 4.3,
    speed: 0.68,
    spread: 0.85,
    opacity: 0.34,
  });
  group.add(chimneySmoke.points);

  // 5. Bosque otoñal instanciado en carmesí, rojo óxido, naranja quemado y ámbar (3 draw calls)
  const rand = createSeededRandom(4408);
  const autumnPairs = [
    [0xb91c1c, 0xdc4420],
    [0xdc2626, 0xea681e],
    [0xea580c, 0xf59e0b],
    [0xd97706, 0xc2410c],
    [0xf59e0b, 0xd97706],
    [0xc2410c, 0xb91c1c],
  ];

  const treeCoords = [
    [13.5, 8.5], [24.0, 7.5], [35.5, 6.5], [44.0, 9.5],
    [43.5, 17.5], [32.0, 23.0], [29.5, 31.5], [16.5, 35.5],
    [8.0, 35.0], [7.0, 18.0], [26.0, 20.5], [17.0, 21.5],
    [6.5, 25.0], [34.5, 28.0], [22.0, 42.5], [11.5, 43.0],
    [31.0, 35.5], [41.5, 23.0], [27.5, 11.0], [18.5, 31.5],
  ];

  const treeItems = [];
  treeCoords.forEach(([tx, tz], idx) => {
    const r = Math.hypot(tx, tz);
    if (r > 36.2 && r < 41.8) return;
    const [colorA, colorB] = autumnPairs[idx % autumnPairs.length];
    treeItems.push({
      x: tx,
      y: getAutumnHeight(tx, tz) - 0.1,
      z: tz,
      scale: 0.78 + rand() * 0.45,
      rotY: rand() * Math.PI * 2,
      colorA,
      colorB,
    });
  });
  group.add(createInstancedAutumnTrees(treeItems));

  // 6. Faroles ámbar instanciados (2 draw calls)
  const lampCoords = [[14.5, 13.5], [21.0, 21.5], [16.5, 29.5], [27.5, 16.5]].map(([lx, lz]) => [
    lx,
    getAutumnHeight(lx, lz),
    lz,
  ]);
  group.add(createInstancedLampPosts(lampCoords, 0xff8c3b));

  tagInteractive(group, AUTUMN_METADATA, false);

  return {
    group,
    update(delta, elapsed) {
      bladesPivotGroup.rotation.z -= 0.95 * delta;
      chimneySmoke.update(delta, elapsed);
    },
  };
}
