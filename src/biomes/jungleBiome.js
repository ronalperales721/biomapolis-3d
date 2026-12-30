import * as THREE from 'three';
import {
  getJungleHeight,
  getJungleRiverPoint,
  distanceToJungleRiver,
  createSeededRandom,
} from '../utils/mathNoise.js';
import {
  createSectorTerrainGeometry,
  createPalmTree,
  createInstancedLampPosts,
  createRisingPuffSystem,
  safeMergeGeometries,
  enableShadows,
  tagInteractive,
} from '../utils/geometryHelpers.js';

const JUNGLE_METADATA = {
  biomeId: 'jungle',
  tag: 'BIOMA 3 • SUROESTE (−X, +Z)',
  title: 'Distrito Selva Tropical',
  description:
    'Jungla húmeda alimentada por una cascada con bruma ascendente hacia un río serpentino. Alberga árboles gigantes instanciados, casas-árbol con puentes colgantes, lianas en TubeGeometry, flores exóticas y luciérnagas nocturnas.',
  climate: '+29 °C • Humedad 88 % y lluvia tropical ligera',
  geometries: 'BufferGeometry (río), InstancedMesh (bosque/rocas/flores), TubeGeometry (lianas y puentes)',
  materials: 'MeshStandardMaterial PBR, agua/cascada con desplazamiento UV y luciérnagas emisivas con Bloom',
  cameraPreset: 'jungle',
};

const LANDMARKS = {
  waterfall: {
    ...JUNGLE_METADATA,
    landmarkId: 'jungle_waterfall',
    tag: 'HITO • SELVA TROPICAL',
    title: 'Cascada Climática y Río Serpentino',
    description: 'Tres conductos hidráulicos del núcleo central alimentan una cascada espumosa con vapor ascendente que desemboca en un río turquesa animado.',
    materials: 'Textura de espuma y normalMap con desplazamiento continuo en waterAnimation.js',
  },
  treehouses: {
    ...JUNGLE_METADATA,
    landmarkId: 'jungle_treehouses',
    tag: 'HITO • SELVA TROPICAL',
    title: 'Aldea de Casas-Árbol y Puentes',
    description: 'Tres plataformas elevadas rodeando árboles gigantes unidas mediante puentes colgantes en curva catenaria y lianas colgantes.',
    geometries: 'CylinderGeometry + ConeGeometry + tablones fusionados + TubeGeometry en catenaria',
  },
};

/** Construye un árbol gigante con casa-árbol elevada (geometrías agrupadas para pocos draw calls) */
function createTreehouseTree(barkMap, scale = 1.0) {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    color: 0x8b6240,
    roughness: 0.92,
  });

  // Tronco + 4 raíces tabulares fusionados en 1 malla
  const trunkH = 7.6;
  const trunkGeos = [(() => { const g = new THREE.CylinderGeometry(0.65, 1.15, trunkH, 10); g.translate(0, trunkH / 2, 0); return g; })()];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const r = new THREE.BoxGeometry(0.42, 1.9, 1.4);
    r.rotateX(0.25);
    r.rotateY(-a);
    r.translate(Math.cos(a) * 0.95, 0.75, Math.sin(a) * 0.95);
    trunkGeos.push(r);
  }
  group.add(new THREE.Mesh(safeMergeGeometries(trunkGeos), barkMat));
  trunkGeos.forEach((g) => g.dispose());

  // Copa multicapa fusionada en 2 tonos esmeralda (2 draw calls)
  const crown = new THREE.Group();
  crown.position.y = trunkH + 0.6;
  const darkGeos = [
    [0, 1.1, 0, 2.55],
    [-1.8, 0.25, 0.8, 1.85],
    [-0.7, 0.5, -1.6, 1.7],
  ].map(([cx, cy, cz, rad]) => {
    const g = new THREE.DodecahedronGeometry(rad, 1);
    g.scale(1, 0.74, 1);
    g.translate(cx, cy, cz);
    return g;
  });
  const lightGeos = [
    [1.85, 0.35, -0.7, 1.95],
    [0.5, 0.4, 1.7, 1.75],
  ].map(([cx, cy, cz, rad]) => {
    const g = new THREE.DodecahedronGeometry(rad, 1);
    g.scale(1, 0.74, 1);
    g.translate(cx, cy, cz);
    return g;
  });

  crown.add(new THREE.Mesh(safeMergeGeometries(darkGeos), new THREE.MeshStandardMaterial({ color: 0x1d6f38, roughness: 0.82, flatShading: true })));
  crown.add(new THREE.Mesh(safeMergeGeometries(lightGeos), new THREE.MeshStandardMaterial({ color: 0x359e48, roughness: 0.82, flatShading: true })));
  darkGeos.forEach((g) => g.dispose());
  lightGeos.forEach((g) => g.dispose());
  group.add(crown);
  group.userData.swayTarget = crown;

  // Casa-árbol elevada (plataforma + cabaña fusionadas)
  const woodMat = new THREE.MeshStandardMaterial({ map: barkMap, color: 0xb6814e, roughness: 0.88 });
  const deckGeo = new THREE.CylinderGeometry(2.35, 2.1, 0.35, 12);
  deckGeo.translate(0, 4.2, 0);
  const hutGeo = new THREE.CylinderGeometry(1.45, 1.55, 1.8, 10);
  hutGeo.translate(0, 5.2, 0);
  group.add(new THREE.Mesh(safeMergeGeometries([deckGeo, hutGeo]), woodMat));
  deckGeo.dispose();
  hutGeo.dispose();

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 1.35, 10),
    new THREE.MeshStandardMaterial({ color: 0x5c7c2f, roughness: 0.88 })
  );
  roof.position.y = 6.65;
  group.add(roof);

  // 4 ventanas emisivas fusionadas en 1 malla
  const winGeos = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2;
    const wg = new THREE.BoxGeometry(0.45, 0.55, 0.12);
    wg.rotateY(-a + Math.PI / 2);
    wg.translate(Math.cos(a) * 1.52, 5.25, Math.sin(a) * 1.52);
    return wg;
  });
  group.add(new THREE.Mesh(
    safeMergeGeometries(winGeos),
    new THREE.MeshStandardMaterial({ color: 0xffdf85, emissive: 0xffa732, emissiveIntensity: 1.45 })
  ));
  winGeos.forEach((g) => g.dispose());

  group.scale.setScalar(scale);
  return enableShadows(group);
}

/** Construye un puente colgante optimizado (tablones fusionados en 1 malla + 2 cuerdas) */
function createSuspensionBridge(startVec, endVec) {
  const group = new THREE.Group();
  const mid = startVec.clone().lerp(endVec, 0.5);
  mid.y -= 1.05;

  const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
  const plankCount = 16;
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x8f5b34, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.95 });

  const leftPts = [];
  const rightPts = [];
  const plankGeos = [];
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount;
    const pt = curve.getPoint(t);
    curve.getTangent(t, dir);
    side.set(-dir.z, 0, dir.x).normalize();

    if (i < plankCount) {
      dummy.position.copy(pt);
      dummy.lookAt(pt.clone().add(dir));
      dummy.updateMatrix();
      const pg = new THREE.BoxGeometry(1.35, 0.12, 0.42);
      pg.applyMatrix4(dummy.matrix);
      plankGeos.push(pg);
    }

    leftPts.push(pt.clone().addScaledVector(side, 0.65).add(new THREE.Vector3(0, 0.65, 0)));
    rightPts.push(pt.clone().addScaledVector(side, -0.65).add(new THREE.Vector3(0, 0.65, 0)));
  }

  group.add(new THREE.Mesh(safeMergeGeometries(plankGeos), plankMat));
  plankGeos.forEach((g) => g.dispose());

  const ropeL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 20, 0.055, 6, false);
  const ropeR = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 20, 0.055, 6, false);
  group.add(new THREE.Mesh(safeMergeGeometries([ropeL, ropeR]), ropeMat));
  ropeL.dispose();
  ropeR.dispose();

  return enableShadows(group);
}

/** Construye lianas colgantes curvas en TubeGeometry entre dos árboles selváticos */
function createHangingLianas(pairs) {
  const lianaGeos = [];
  pairs.forEach(([a, b, sag]) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    lianaGeos.push(new THREE.TubeGeometry(curve, 16, 0.08, 6, false));
  });
  const merged = safeMergeGeometries(lianaGeos);
  lianaGeos.forEach((g) => g.dispose());
  return enableShadows(
    new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: 0x2d6b2f, roughness: 0.88 })),
    true,
    false
  );
}

/** Bosque de árboles selváticos instanciados (3 InstancedMesh => 3 draw calls para todo el bosque) */
function createInstancedJungleTrees(items, barkMap) {
  const group = new THREE.Group();
  const count = items.length;
  if (count === 0) return group;

  const trunkH = 5.4;
  const trunkGeos = [(() => { const g = new THREE.CylinderGeometry(0.6, 1.05, trunkH, 8); g.translate(0, trunkH / 2, 0); return g; })()];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const r = new THREE.BoxGeometry(0.38, 1.6, 1.2);
    r.rotateX(0.25);
    r.rotateY(-a);
    r.translate(Math.cos(a) * 0.85, 0.65, Math.sin(a) * 0.85);
    trunkGeos.push(r);
  }
  const mergedTrunk = safeMergeGeometries(trunkGeos);
  trunkGeos.forEach((g) => g.dispose());

  const darkGeos = [
    [0, trunkH + 1.5, 0, 2.45],
    [-1.7, trunkH + 0.8, 0.75, 1.75],
    [-0.65, trunkH + 0.95, -1.5, 1.65],
  ].map(([x, y, z, rad]) => {
    const g = new THREE.DodecahedronGeometry(rad, 1);
    g.scale(1, 0.74, 1);
    g.translate(x, y, z);
    return g;
  });
  const lightGeos = [
    [1.75, trunkH + 0.9, -0.65, 1.85],
    [0.5, trunkH + 0.95, 1.6, 1.65],
  ].map(([x, y, z, rad]) => {
    const g = new THREE.DodecahedronGeometry(rad, 1);
    g.scale(1, 0.74, 1);
    g.translate(x, y, z);
    return g;
  });

  const mergedDark = safeMergeGeometries(darkGeos);
  const mergedLight = safeMergeGeometries(lightGeos);
  darkGeos.forEach((g) => g.dispose());
  lightGeos.forEach((g) => g.dispose());

  const trunkMesh = new THREE.InstancedMesh(
    mergedTrunk,
    new THREE.MeshStandardMaterial({ map: barkMap, color: 0x8b6240, roughness: 0.92 }),
    count
  );
  const darkMesh = new THREE.InstancedMesh(
    mergedDark,
    new THREE.MeshStandardMaterial({ color: 0x1c6b36, roughness: 0.82, flatShading: true }),
    count
  );
  const lightMesh = new THREE.InstancedMesh(
    mergedLight,
    new THREE.MeshStandardMaterial({ color: 0x36a149, roughness: 0.82, flatShading: true }),
    count
  );

  const dummy = new THREE.Object3D();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.rotY, 0);
    dummy.scale.setScalar(it.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
    darkMesh.setMatrixAt(i, dummy.matrix);
    lightMesh.setMatrixAt(i, dummy.matrix);
  });

  [trunkMesh, darkMesh, lightMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  return enableShadows(group);
}

function createRiverMesh(waterNormal) {
  const steps = 40;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = getJungleRiverPoint(t);
    const pNext = getJungleRiverPoint(Math.min(1, t + 0.02));
    const dx = pNext.x - p.x;
    const dz = pNext.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const halfWidth = 2.9 + Math.sin(t * Math.PI) * 1.1;

    const yWater = -0.08;
    positions.push(p.x - nx * halfWidth, yWater, p.z - nz * halfWidth);
    positions.push(p.x + nx * halfWidth, yWater, p.z + nz * halfWidth);
    uvs.push(0, t * 4.5);
    uvs.push(1, t * 4.5);

    if (i < steps) {
      const idx = i * 2;
      indices.push(idx, idx + 1, idx + 2);
      indices.push(idx + 1, idx + 3, idx + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({
      color: 0x1eb8b4,
      emissive: 0x0a585c,
      emissiveIntensity: 0.24,
      normalMap: waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.92,
    })
  );
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Construye el Bioma 3: Distrito Selva Tropical (cuadrante SW: -X, +Z).
 */
export function createJungleBiome(textures) {
  const group = new THREE.Group();
  group.name = 'jungleBiomeGroup';

  // 1. Terreno húmedo con cauce esculpido
  const terrainGeo = createSectorTerrainGeometry({
    startAngle: Math.PI * 0.5,
    endAngle: Math.PI,
    heightFn: getJungleHeight,
  });
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: textures.jungle.earthMap,
      normalMap: textures.jungle.earthNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xdff2d8,
      roughness: 0.76,
      metalness: 0.02,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Cascada desde tuberías del muro + río serpentino + bruma ascendente
  const waterfallRiverGroup = new THREE.Group();
  waterfallRiverGroup.name = 'waterfallRiverGroup';

  const riverWaterNormal = textures.jungle.waterNormal.clone();
  riverWaterNormal.needsUpdate = true;
  const waterfallTex = textures.jungle.waterfallMap.clone();
  waterfallTex.needsUpdate = true;

  waterfallRiverGroup.add(createRiverMesh(riverWaterNormal));

  const wfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.4, 4.5, 8.4),
    new THREE.Vector3(-9.7, 3.3, 9.7),
    new THREE.Vector3(-10.5, 1.4, 10.5),
    new THREE.Vector3(-10.9, -0.25, 10.9),
  ]);
  const wfSegs = 20;
  const wfPos = [];
  const wfUvs = [];
  const wfIdx = [];
  const wfSide = new THREE.Vector3(1, 0, 1).normalize();
  for (let i = 0; i <= wfSegs; i++) {
    const t = i / wfSegs;
    const p = wfCurve.getPoint(t);
    const hw = 1.65 + t * 0.55;
    wfPos.push(p.x - wfSide.x * hw, p.y, p.z - wfSide.z * hw);
    wfPos.push(p.x + wfSide.x * hw, p.y, p.z + wfSide.z * hw);
    wfUvs.push(0, t * 2.2);
    wfUvs.push(1, t * 2.2);
    if (i < wfSegs) {
      const k = i * 2;
      wfIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const wfGeo = new THREE.BufferGeometry();
  wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(wfPos, 3));
  wfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wfUvs, 2));
  wfGeo.setIndex(wfIdx);
  wfGeo.computeVertexNormals();

  waterfallRiverGroup.add(new THREE.Mesh(
    wfGeo,
    new THREE.MeshStandardMaterial({
      map: waterfallTex,
      color: 0xc2f8ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    })
  ));

  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 2.7, 24),
    new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.68, side: THREE.DoubleSide })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(-11.0, -0.02, 11.0);
  waterfallRiverGroup.add(foamRing);

  // 3 tuberías metálicas de descarga fusionadas en 1 malla
  const spoutGeos = [-1.0, 0, 1.0].map((offset) => {
    const g = new THREE.CylinderGeometry(0.36, 0.36, 2.2, 12);
    g.rotateX(Math.PI / 2);
    g.rotateZ(Math.PI / 4);
    g.translate(-8.0 + offset * 0.7, 4.65, 8.0 + offset * 0.7);
    return g;
  });
  waterfallRiverGroup.add(new THREE.Mesh(
    safeMergeGeometries(spoutGeos),
    new THREE.MeshStandardMaterial({ map: textures.walls.metalMap, color: 0x9aaec2, metalness: 0.72, roughness: 0.34 })
  ));
  spoutGeos.forEach((g) => g.dispose());

  // Bruma/vapor ascendente en la poza de la cascada
  const waterfallMist = createRisingPuffSystem(
    [new THREE.Vector3(-11.0, 0.25, 11.0), new THREE.Vector3(-12.2, 0.2, 12.2)],
    textures.particles.snow,
    { particlesPerOrigin: 12, color: 0xdffbff, size: 2.35, maxRise: 3.6, speed: 0.95, spread: 1.5, opacity: 0.34 }
  );
  waterfallRiverGroup.add(waterfallMist.points);

  tagInteractive(waterfallRiverGroup, LANDMARKS.waterfall, true);
  group.add(waterfallRiverGroup);

  // 3. Casas-árbol elevadas, puentes colgantes y lianas en TubeGeometry
  const treehouseClusterGroup = new THREE.Group();
  treehouseClusterGroup.name = 'treehouseClusterGroup';
  const swayCrowns = [];

  const th1Pos = new THREE.Vector3(-27.5, getJungleHeight(-27.5, 13.5) - 0.15, 13.5);
  const th2Pos = new THREE.Vector3(-12.5, getJungleHeight(-12.5, 27.5) - 0.15, 27.5);
  const th3Pos = new THREE.Vector3(-31.5, getJungleHeight(-31.5, 26.5) - 0.15, 26.5);

  [th1Pos, th2Pos, th3Pos].forEach((pos, i) => {
    const tree = createTreehouseTree(textures.jungle.barkMap, i === 0 ? 1.08 : 0.96);
    tree.position.copy(pos);
    tree.rotation.y = i * 1.4;
    treehouseClusterGroup.add(tree);
    if (tree.userData.swayTarget) swayCrowns.push({ obj: tree.userData.swayTarget, phase: i * 1.2 });
  });

  treehouseClusterGroup.add(
    createSuspensionBridge(
      th1Pos.clone().add(new THREE.Vector3(1.5, 4.3, 1.5)),
      th2Pos.clone().add(new THREE.Vector3(-1.4, 4.1, -1.4))
    ),
    createSuspensionBridge(
      th1Pos.clone().add(new THREE.Vector3(-0.6, 4.3, 1.8)),
      th3Pos.clone().add(new THREE.Vector3(0.7, 4.1, -1.6))
    )
  );

  // Lianas colgantes curvas en TubeGeometry entre copas
  treehouseClusterGroup.add(
    createHangingLianas([
      [th1Pos.clone().add(new THREE.Vector3(0.8, 7.2, 0.5)), th2Pos.clone().add(new THREE.Vector3(-0.5, 6.8, -0.5)), 2.8],
      [th1Pos.clone().add(new THREE.Vector3(-1.0, 7.0, 0.8)), th3Pos.clone().add(new THREE.Vector3(0.4, 6.7, -0.6)), 2.5],
      [th2Pos.clone().add(new THREE.Vector3(-1.2, 6.5, 0.4)), th3Pos.clone().add(new THREE.Vector3(1.2, 6.4, 0.2)), 3.2],
    ])
  );

  tagInteractive(treehouseClusterGroup, LANDMARKS.treehouses, true);
  group.add(treehouseClusterGroup);

  // 4. Bosque instanciado selvático, palmeras, rocas musgosas instanciadas y flores instanciadas
  const canopyTreesGroup = new THREE.Group();
  canopyTreesGroup.name = 'canopyTreesGroup';
  const rand = createSeededRandom(3309);

  const treeCoords = [
    [-21.5, 9.0], [-33.5, 7.5], [-43.5, 8.5], [-44.0, 17.5],
    [-35.0, 19.0], [-21.0, 32.0], [-9.0, 34.5], [-6.5, 21.0],
    [-16.0, 42.5], [-31.0, 36.5], [-38.5, 29.0], [-7.5, 44.0],
    [-25.5, 22.0], [-16.5, 19.5], [-42.0, 23.5],
  ];

  const jungleItems = [];
  treeCoords.forEach(([tx, tz]) => {
    const r = Math.hypot(tx, tz);
    if ((r > 36.0 && r < 42.0) || distanceToJungleRiver(tx, tz) < 4.3) return;
    jungleItems.push({
      x: tx,
      y: getJungleHeight(tx, tz) - 0.15,
      z: tz,
      scale: 0.72 + rand() * 0.45,
      rotY: rand() * Math.PI * 2,
    });
  });
  canopyTreesGroup.add(createInstancedJungleTrees(jungleItems, textures.jungle.barkMap));

  const palmCoords = [[-22.5, 34.5], [-30.0, 32.5], [-16.5, 33.5], [-43.5, 13.0], [-12.5, 43.5]];
  palmCoords.forEach(([px, pz], idx) => {
    const palm = createPalmTree(textures.desert.palmAlpha, 0.78 + rand() * 0.3);
    palm.position.set(px, getJungleHeight(px, pz) - 0.1, pz);
    palm.rotation.y = rand() * Math.PI * 2;
    canopyTreesGroup.add(palm);
    if (palm.userData.swayTarget) swayCrowns.push({ obj: palm.userData.swayTarget, phase: idx + 5 });
  });

  // Rocas musgosas y flores exóticas instanciadas (2 draw calls totales en lugar de 27)
  const rockPts = [];
  const flowerPts = [];
  const flowerColors = [0xe84a7f, 0xf59e0b, 0xf43f5e, 0xfacc15];
  for (let i = 0; i < 18; i++) {
    const t = 0.08 + (i / 18) * 0.84;
    const p = getJungleRiverPoint(t);
    const side = i % 2 === 0 ? 1 : -1;
    const rx = p.x + side * (3.5 + rand() * 1.6);
    const rz = p.z - side * (0.9 + rand() * 1.2);
    if (rx > -3.5 || rz < 3.5 || Math.hypot(rx, rz) > 47.0) continue;
    rockPts.push({ x: rx, y: getJungleHeight(rx, rz) + 0.15, z: rz, s: 0.65 + rand() * 0.65 });
    if (i % 2 === 0) {
      flowerPts.push({
        x: rx + 0.65,
        y: getJungleHeight(rx + 0.65, rz) + 0.3,
        z: rz + 0.4,
        color: flowerColors[i % flowerColors.length],
      });
    }
  }

  const dummy = new THREE.Object3D();
  const rockInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.0, 0),
    new THREE.MeshStandardMaterial({ map: textures.jungle.rockMap, roughness: 0.88, flatShading: true }),
    rockPts.length
  );
  rockPts.forEach((rp, i) => {
    dummy.position.set(rp.x, rp.y, rp.z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(rp.s * 1.2, rp.s * 0.72, rp.s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  enableShadows(rockInst);
  canopyTreesGroup.add(rockInst);

  const flowerInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x331122, emissiveIntensity: 0.3, roughness: 0.55 }),
    flowerPts.length
  );
  const col = new THREE.Color();
  flowerPts.forEach((fp, i) => {
    dummy.position.set(fp.x, fp.y, fp.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    col.setHex(fp.color);
    flowerInst.setColorAt(i, col);
  });
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  canopyTreesGroup.add(flowerInst);
  group.add(canopyTreesGroup);

  // 5. Luciérnagas luminosas sobre la selva (resplandecen especialmente en Atardecer y Noche)
  const fireflyCount = 48;
  const ffBase = [];
  const ffPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const r = 14 + rand() * 30;
    const a = Math.PI * 0.56 + rand() * (Math.PI * 0.38);
    const fx = r * Math.cos(a);
    const fz = r * Math.sin(a);
    const fy = 1.6 + rand() * 6.5;
    ffBase.push({ x: fx, y: fy, z: fz, ph: rand() * Math.PI * 2 });
    ffPos[i * 3] = fx;
    ffPos[i * 3 + 1] = fy;
    ffPos[i * 3 + 2] = fz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    size: 0.85,
    map: textures.particles.snow,
    color: 0xd9ff70,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  // Faroles instanciados
  const lampCoords = [[-22.0, 15.0], [-16.0, 23.0]].map(([lx, lz]) => [lx, getJungleHeight(lx, lz), lz]);
  group.add(createInstancedLampPosts(lampCoords, 0x6ef2d6));

  tagInteractive(group, JUNGLE_METADATA, false);

  let targetFireflyOpacity = 0.25;

  return {
    group,
    animatedTextures: [riverWaterNormal, waterfallTex],
    setNightMode(mode) {
      targetFireflyOpacity = mode === 'night' ? 0.96 : mode === 'sunset' ? 0.68 : 0.22;
    },
    update(delta, elapsed) {
      foamRing.scale.setScalar(1.0 + Math.sin(elapsed * 4.2) * 0.08);
      waterfallMist.update(delta, elapsed);

      // Movimiento orgánico de luciérnagas + transición suave de intensidad
      ffMat.opacity = THREE.MathUtils.lerp(ffMat.opacity, targetFireflyOpacity, Math.min(1, delta * 3));
      const posAttr = ffGeo.attributes.position;
      for (let i = 0; i < fireflyCount; i++) {
        const b = ffBase[i];
        posAttr.setXYZ(
          i,
          b.x + Math.sin(elapsed * 1.1 + b.ph) * 0.9,
          b.y + Math.sin(elapsed * 1.7 + b.ph * 1.3) * 0.55,
          b.z + Math.cos(elapsed * 0.95 + b.ph) * 0.9
        );
      }
      posAttr.needsUpdate = true;

      swayCrowns.forEach(({ obj, phase }) => {
        obj.rotation.z = Math.sin(elapsed * 1.35 + phase) * 0.032;
      });
    },
  };
}
