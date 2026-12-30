import * as THREE from 'three';
import { enableShadows, tagInteractive } from '../utils/geometryHelpers.js';

const MONORAIL_METADATA = {
  biomeId: 'monorail',
  landmarkId: 'monorail',
  tag: 'TRANSPORTE INTER-BIOMAS',
  title: 'Monorriel Elevado Circular',
  description:
    'Sistema ferroviario elevado en anillo (radio 39 u) que enlaza los cuatro distritos climáticos atravesando los arcos iluminados de cada muro divisorio. Pulsa [5] para viajar en primera persona a bordo.',
  climate: 'Cabinas climatizadas automáticas (22 °C constante)',
  geometries: 'TubeGeometry sobre CatmullRomCurve3 cerrada, pilares en InstancedMesh y vagones compuestos',
  materials: 'MeshStandardMaterial metálico satinado, vidrio panorámico oscuro y faros emisivos con Bloom',
  cameraPreset: 'monorail',
};

/** Crea un vagón estilizado del tren futurista */
function createCarriage(isLead = false) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.42,
    roughness: 0.28,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    metalness: 0.5,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.65,
    metalness: 0.7,
    roughness: 0.15,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.32, 3.3), bodyMat);
  hull.position.y = 0.85;
  car.add(hull);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 3.35), stripeMat);
  stripe.position.y = 0.45;
  car.add(stripe);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(1.49, 0.48, 2.75), glassMat);
  windows.position.y = 1.02;
  car.add(windows);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, 3.1), bodyMat);
  roof.position.y = 1.58;
  car.add(roof);

  if (isLead) {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.25, 8), bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.82, 2.2);
    car.add(nose);

    const headlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xe0f8ff,
        emissive: 0x7dd3fc,
        emissiveIntensity: 2.6,
      })
    );
    headlight.position.set(0, 0.68, 2.64);
    car.add(headlight);
  }

  return enableShadows(car);
}

/**
 * Construye la vía elevada circular (R = 39 u, y = 4.25 u), pilares optimizados con InstancedMesh
 * y dos trenes articulados de 3 vagones. Expone getLeadCameraPose() para vista subjetiva [5].
 */
export function createMonorail(textures) {
  const group = new THREE.Group();
  group.name = 'monorailGroup';

  const RADIUS = 39.0;
  const TRACK_Y = 4.25;

  const curvePoints = [];
  const segments = 32;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    curvePoints.push(new THREE.Vector3(Math.cos(angle) * RADIUS, TRACK_Y, Math.sin(angle) * RADIUS));
  }
  const trackCurve = new THREE.CatmullRomCurve3(curvePoints, true);

  // Viga tubular principal (TubeGeometry)
  const railMat = new THREE.MeshStandardMaterial({
    map: textures.walls.metalMap,
    color: 0xcbd5e1,
    metalness: 0.55,
    roughness: 0.36,
  });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(trackCurve, 128, 0.48, 10, true), railMat));

  // Riel superior guía iluminado
  const guideRail = new THREE.Mesh(
    new THREE.TorusGeometry(RADIUS, 0.14, 8, 128),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      metalness: 0.7,
    })
  );
  guideRail.rotation.x = Math.PI / 2;
  guideRail.position.y = TRACK_Y + 0.42;
  group.add(guideRail);

  // Pilares de soporte agrupados en 1 solo InstancedMesh (1 draw call en vez de 20)
  const pillarCoords = [];
  const pillarCount = 24;
  for (let i = 0; i < pillarCount; i++) {
    const a = (i / pillarCount) * Math.PI * 2;
    const mod90 = Math.abs(((a + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4);
    if (mod90 < 0.14) continue;
    pillarCoords.push([Math.cos(a) * RADIUS, (TRACK_Y - 0.8) / 2, Math.sin(a) * RADIUS]);
  }

  const pillarGeo = new THREE.CylinderGeometry(0.36, 0.52, TRACK_Y + 0.9, 10);
  const pillarMat = new THREE.MeshStandardMaterial({
    map: textures.walls.concreteMap,
    color: 0xaab8c6,
    roughness: 0.65,
    metalness: 0.2,
  });
  const pillarsInstanced = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCoords.length);
  pillarsInstanced.name = 'supportPillarsInstanced';
  const dummy = new THREE.Object3D();
  pillarCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    pillarsInstanced.setMatrixAt(i, dummy.matrix);
  });
  pillarsInstanced.instanceMatrix.needsUpdate = true;
  pillarsInstanced.computeBoundingSphere();
  group.add(pillarsInstanced);

  // Dos trenes articulados (3 vagones cada uno) en extremos opuestos del circuito
  const trains = [
    { offsetT: 0.14, cars: [createCarriage(true), createCarriage(false), createCarriage(false)] },
    { offsetT: 0.64, cars: [createCarriage(true), createCarriage(false), createCarriage(false)] },
  ];

  const trainGroup = new THREE.Group();
  trainGroup.name = 'trainGroup';
  trains.forEach((tr) => tr.cars.forEach((c) => trainGroup.add(c)));
  group.add(trainGroup);

  enableShadows(group);
  tagInteractive(group, MONORAIL_METADATA, true);

  let progress = 0;
  const carSpacingT = 0.016;
  const tempPos = new THREE.Vector3();
  const tempNext = new THREE.Vector3();

  function positionTrains() {
    trains.forEach((tr) => {
      tr.cars.forEach((car, idx) => {
        const t = (progress + tr.offsetT - idx * carSpacingT + 10) % 1;
        const tAhead = (t + 0.005) % 1;
        trackCurve.getPointAt(t, tempPos);
        trackCurve.getPointAt(tAhead, tempNext);
        car.position.set(tempPos.x, tempPos.y + 0.25, tempPos.z);
        car.lookAt(tempNext.x, tempNext.y + 0.25, tempNext.z);
      });
    });
  }

  positionTrains();

  /**
   * Calcula la posición y el punto de mira para la cámara subjetiva [5] sobre el tren líder,
   * ofreciendo un recorrido panorámico en primera persona a través de los 4 biomas y túneles.
   */
  function getLeadCameraPose(outPosition, outLookAt) {
    const tLead = (progress + trains[0].offsetT + 0.006) % 1;
    const tLook = (tLead + 0.042) % 1;
    trackCurve.getPointAt(tLead, outPosition);
    trackCurve.getPointAt(tLook, outLookAt);
    // Situar cámara justo encima de la cabina frontal mirando ligeramente hacia el horizonte y el interior
    outPosition.y += 2.35;
    outLookAt.y += 1.65;
    return outPosition;
  }

  return {
    group,
    trackCurve,
    getLeadCameraPose,
    update(delta) {
      progress = (progress + delta * 0.030) % 1;
      positionTrains();
    },
  };
}
