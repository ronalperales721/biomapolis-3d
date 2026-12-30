import * as THREE from 'three';
import { enableShadows, tagInteractive } from '../utils/geometryHelpers.js';

const HUB_METADATA = {
  biomeId: 'hub',
  tag: 'NÚCLEO CENTRAL (0, 0, 0)',
  title: 'Torre Central de Control Climático',
  description:
    'Eje geométrico y energético donde convergen los 4 muros climáticos. Regula la temperatura, humedad y circulación de aire de cada distrito mediante anillos giroscópicos y su núcleo luminoso superior.',
  climate: 'Estación central templada (21 °C • Presión estable)',
  geometries: 'CylinderGeometry escalonada, TorusGeometry (anillos), SphereGeometry (núcleo) y BoxGeometry',
  materials: 'MeshStandardMaterial metálico/vidrio y emisivo pulsante animado en tiempo real',
  cameraPreset: 'hub',
};

/**
 * Construye la Plaza Circular Central (R = 11.4 u) y la Torre de Control Climático en (0, 0, 0).
 */
export function createCentralHub(textures) {
  const group = new THREE.Group();
  group.name = 'centralHubGroup';

  // 1. Disco de la plaza central con anillo vial estilizado
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(11.4, 11.6, 0.7, 48),
    new THREE.MeshStandardMaterial({
      map: textures.walls.concreteMap,
      color: 0xdbe4ee,
      roughness: 0.72,
    })
  );
  plazaBase.position.y = 0.0;
  group.add(plazaBase);

  const roadRing = new THREE.Mesh(
    new THREE.RingGeometry(6.2, 9.6, 48),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, side: THREE.DoubleSide })
  );
  roadRing.rotation.x = -Math.PI / 2;
  roadRing.position.y = 0.37;
  group.add(roadRing);

  const laneDash = new THREE.Mesh(
    new THREE.RingGeometry(7.82, 7.98, 48),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
  );
  laneDash.rotation.x = -Math.PI / 2;
  laneDash.position.y = 0.39;
  group.add(laneDash);

  // Muro anular bajo perimetral de la plaza (se alinea con el arranque de los 4 muros en cruz)
  const hubRingWall = new THREE.Mesh(
    new THREE.TorusGeometry(11.2, 0.75, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.25 })
  );
  hubRingWall.rotation.x = Math.PI / 2;
  hubRingWall.position.y = 4.6;
  group.add(hubRingWall);

  // 8 pilares perimetrales de la plaza formando pórticos hacia los 4 biomas
  const pillarMat = new THREE.MeshStandardMaterial({
    map: textures.walls.concreteMap,
    color: 0xc8d4e0,
    roughness: 0.6,
    metalness: 0.2,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.5), pillarMat);
    pil.position.set(Math.cos(a) * 11.2, 2.4, Math.sin(a) * 11.2);
    pil.rotation.y = -a;
    group.add(pil);
  }

  // 2. Torre Central de Control Climático
  const spireGroup = new THREE.Group();
  spireGroup.name = 'spireTowerGroup';

  const whiteMetalMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.45,
    roughness: 0.28,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    map: textures.walls.metalMap,
    color: 0x3b4d63,
    metalness: 0.75,
    roughness: 0.3,
  });
  const glassCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    metalness: 0.3,
    roughness: 0.15,
  });

  // Base escalonada futurista
  const podium1 = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.2, 16), whiteMetalMat);
  podium1.position.y = 0.95;
  spireGroup.add(podium1);

  const podium2 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.7, 1.8, 16), darkMetalMat);
  podium2.position.y = 2.4;
  spireGroup.add(podium2);

  // Fuste estilizado de la aguja
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.85, 13.5, 20), whiteMetalMat);
  shaft.position.y = 9.8;
  spireGroup.add(shaft);

  // 4 aletas estructurales + franjas luminosas verticales hacia cada bioma
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 14.2, 2.4), whiteMetalMat);
    fin.position.set(Math.cos(angle) * 2.1, 8.6, Math.sin(angle) * 2.1);
    fin.rotation.y = -angle + Math.PI / 2;
    spireGroup.add(fin);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 13.2, 0.32), glassCyanMat);
    glowStrip.position.set(Math.cos(angle) * 2.85, 9.2, Math.sin(angle) * 2.85);
    glowStrip.rotation.y = -angle + Math.PI / 2;
    spireGroup.add(glowStrip);
  }

  // Plataforma mirador superior
  const crownDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 2.2, 1.4, 24), whiteMetalMat);
  crownDeck.position.y = 17.2;
  spireGroup.add(crownDeck);

  const crownWindow = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.1, 24), glassCyanMat);
  crownWindow.position.y = 18.4;
  spireGroup.add(crownWindow);

  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.9, 1.2, 24), darkMetalMat);
  crownCap.position.y = 19.5;
  spireGroup.add(crownCap);

  // Anillos giroscópicos rotatorios
  const rotatingRingsGroup = new THREE.Group();
  rotatingRingsGroup.name = 'rotatingRingsGroup';
  rotatingRingsGroup.position.y = 22.2;

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.16, 12, 36), whiteMetalMat);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 12, 32), glassCyanMat);
  ringInner.rotation.x = Math.PI / 2;
  rotatingRingsGroup.add(ringOuter, ringInner);
  spireGroup.add(rotatingRingsGroup);

  // Esfera núcleo energético superior (sin auto-sombra para emitir brillo cian uniforme con Bloom)
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xd8f8ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.15,
    metalness: 0.05,
  });
  const energyCore = new THREE.Mesh(new THREE.SphereGeometry(1.32, 24, 24), coreMat);
  energyCore.position.y = 22.2;
  spireGroup.add(energyCore);

  group.add(spireGroup);

  enableShadows(group);
  energyCore.castShadow = false;
  energyCore.receiveShadow = false;
  tagInteractive(group, HUB_METADATA);

  return {
    group,
    update(delta, elapsed) {
      ringOuter.rotation.y += 0.85 * delta;
      ringOuter.rotation.x = Math.sin(elapsed * 0.7) * 0.45;
      ringInner.rotation.z -= 1.35 * delta;
      ringInner.rotation.y += 0.6 * delta;

      const pulse = 1.0 + Math.sin(elapsed * 2.6) * 0.06;
      energyCore.scale.setScalar(pulse);
      coreMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 2.6) * 0.35;
    },
    setNightBoost(mult) {
      glassCyanMat.emissiveIntensity = 0.9 * mult;
    },
  };
}
