import * as THREE from 'three';
import { enableShadows, tagInteractive } from '../utils/geometryHelpers.js';

const WALL_METADATA = {
  biomeId: 'walls',
  tag: 'INGENIERÍA CLIMÁTICA',
  title: 'Muros Climáticos Divisorios',
  description:
    'Murallas monumentales en cruz inspiradas en Zootopia que aíslan los 4 microclimas. Integran turbinas térmicas giratorias, tuberías criogénicas, compuertas de aire seco y arcos iluminados por donde cruza el monorriel.',
  climate: 'Barrera térmica activa (−18 °C a +44 °C entre caras)',
  geometries: 'ExtrudeGeometry (arcos de túnel), BoxGeometry, CylinderGeometry y TorusGeometry',
  materials: 'MeshStandardMaterial con mapas PBR de concreto, metal cepillado y paneles climáticos',
  cameraPreset: 'overview',
};

/**
 * Crea un brazo radial de muralla con abertura de túnel en arco real (ExtrudeGeometry)
 * exactamente a r = 39 u para el paso sin colisiones del monorriel elevado.
 */
function createWallArmGeometry({ startR = 11.4, endR = 50.2, height = 9.4, thickness = 3.2 }) {
  const tunnelCenter = 39.0;
  const tunnelHalfW = 3.1;
  const tunnelSpringY = 5.0;

  const shape = new THREE.Shape();
  shape.moveTo(startR, -0.3);
  // Tramo inferior hasta inicio del túnel
  shape.lineTo(tunnelCenter - tunnelHalfW, -0.3);
  shape.lineTo(tunnelCenter - tunnelHalfW, tunnelSpringY);
  // Arco semicircular superior del túnel (de izq a der)
  shape.absarc(tunnelCenter, tunnelSpringY, tunnelHalfW, Math.PI, 0, true);
  shape.lineTo(tunnelCenter + tunnelHalfW, -0.3);
  shape.lineTo(endR, -0.3);
  shape.lineTo(endR, height);
  shape.lineTo(startR, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 20,
  });

  // Centrar el grosor en Z = 0
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/** Construye una turbina rotatoria montada en la fachada del muro climático */
function createClimateTurbine(metalMat, glowHex) {
  const unit = new THREE.Group();

  // Carcasa cilíndrica empotrada
  const housing = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.24, 10, 24),
    metalMat
  );
  unit.add(housing);

  const backing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.25, 0.3, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 })
  );
  backing.rotation.x = Math.PI / 2;
  backing.position.z = -0.15;
  unit.add(backing);

  // Rotor con 6 aspas giratorias
  const rotor = new THREE.Group();
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.45, 12),
    new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 0.85,
      metalness: 0.4,
      roughness: 0.25,
    })
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.26, 1.05, 0.08);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, metalMat);
    blade.position.set(Math.cos(angle) * 0.62, Math.sin(angle) * 0.62, 0.08);
    blade.rotation.z = angle + Math.PI / 2;
    blade.rotation.y = 0.28;
    rotor.add(blade);
  }
  unit.add(rotor);

  return { unit, rotor };
}

/**
 * Construye los 4 brazos en cruz, los pilares perimetrales, el muro curvo exterior
 * (alto en el sector norte Tundra/Desierto y bajo en el frente sur), detalles térmicos y turbinas.
 */
export function createClimateWalls(textures) {
  const group = new THREE.Group();
  group.name = 'climateWallsGroup';

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.walls.concreteMap,
    normalMap: textures.walls.concreteNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xdce4ec,
    roughness: 0.68,
    metalness: 0.12,
  });

  const warmWallMat = new THREE.MeshStandardMaterial({
    map: textures.walls.concreteMap,
    normalMap: textures.walls.concreteNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0xe6d4bc,
    roughness: 0.75,
    metalness: 0.08,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.5,
    metalness: 0.25,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    map: textures.walls.metalMap,
    color: 0xb7c7d8,
    metalness: 0.72,
    roughness: 0.34,
  });

  const ventMat = new THREE.MeshStandardMaterial({
    map: textures.walls.ventMap,
    roughness: 0.55,
    metalness: 0.45,
  });

  const armGeo = createWallArmGeometry({ startR: 11.4, endR: 50.2, height: 9.4, thickness: 3.2 });
  const turbines = [];
  const tunnelLights = [];

  // Definición de los 4 brazos cardinales:
  // rotY = 0 -> +X (Este, separa Desierto NE de Otoño SE)
  // rotY = PI/2 -> -Z (Norte, separa Tundra NW de Desierto NE)
  // rotY = PI -> -X (Oeste, separa Tundra NW de Selva SW)
  // rotY = -PI/2 -> +Z (Sur, separa Selva SW de Otoño SE)
  const armsConfig = [
    { name: 'crossWallEast', rotY: 0, mat: warmWallMat, glowA: 0xffb347, glowB: 0xff8c3b, tunnelGlow: 0xffbe66 },
    { name: 'crossWallNorth', rotY: Math.PI / 2, mat: concreteMat, glowA: 0x7dd3fc, glowB: 0xffb347, tunnelGlow: 0x93e5ff },
    { name: 'crossWallWest', rotY: Math.PI, mat: concreteMat, glowA: 0x7dd3fc, glowB: 0x5eead4, tunnelGlow: 0x7ee8ff },
    { name: 'crossWallSouth', rotY: -Math.PI / 2, mat: warmWallMat, glowA: 0x5eead4, glowB: 0xff8c3b, tunnelGlow: 0xffb866 },
  ];

  armsConfig.forEach((cfg) => {
    const armGroup = new THREE.Group();
    armGroup.name = cfg.name;
    armGroup.rotation.y = cfg.rotY;

    const wallMesh = new THREE.Mesh(armGeo, cfg.mat);
    armGroup.add(wallMesh);

    // Cornisa superior arquitectónica
    const cap = new THREE.Mesh(new THREE.BoxGeometry(38.9, 0.52, 3.65), capMat);
    cap.position.set(30.8, 9.55, 0);
    armGroup.add(cap);

    // Pilar monumental de remate en el borde urbano (r = 50.2)
    const endPillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10.6, 4.1), capMat);
    endPillar.position.set(50.0, 5.1, 0);
    armGroup.add(endPillar);

    // Aro emisivo interior del túnel en r = 39 u
    const archGlowMat = new THREE.MeshStandardMaterial({
      color: cfg.tunnelGlow,
      emissive: cfg.tunnelGlow,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });
    const archRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.04, 0.15, 10, 24, Math.PI),
      archGlowMat
    );
    archRim.position.set(39.0, 5.0, 0);
    armGroup.add(archRim);
    tunnelLights.push(archGlowMat);

    // Rejillas y turbinas climáticas en ambas caras (r = 20 y r = 29)
    const ventBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 3.55), ventMat);
    ventBox.position.set(20.5, 4.6, 0);
    armGroup.add(ventBox);

    // Turbinas rotatorias (una en cada cara del brazo)
    const tPos = createClimateTurbine(metalMat, cfg.glowA);
    tPos.unit.position.set(28.5, 5.0, 1.72);
    armGroup.add(tPos.unit);
    turbines.push(tPos.rotor);

    const tNeg = createClimateTurbine(metalMat, cfg.glowB);
    tNeg.unit.position.set(28.5, 5.0, -1.72);
    tNeg.unit.rotation.y = Math.PI;
    armGroup.add(tNeg.unit);
    turbines.push(tNeg.rotor);

    // Tubería horizontal industrial a lo largo del muro
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 24, 10), metalMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(23.5, 7.6, 1.82);
    armGroup.add(pipe);

    const pipeBack = pipe.clone();
    pipeBack.position.z = -1.82;
    armGroup.add(pipeBack);

    group.add(armGroup);
  });

  // Muro perimetral curvo alto en la mitad norte (Tundra NW y Desierto NE) para enmarcar el fondo
  const perimeterGroup = new THREE.Group();
  perimeterGroup.name = 'perimeterRingWall';

  const makeCurvedWall = (startAngle, arcLen, height, mat, radius = 49.6) => {
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.65, radius + 0.75, height, 44, 1, true, startAngle, arcLen),
      mat
    );
    outer.position.y = height / 2 - 0.1;
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(radius - 0.65, radius - 0.65, height, 44, 1, true, startAngle, arcLen),
      mat
    );
    inner.material = mat.clone();
    inner.material.side = THREE.BackSide;
    inner.position.y = height / 2 - 0.1;

    // Borde superior curvo con ExtrudeGeometry de anillo
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, radius + 0.75, 0, arcLen, false);
    ringShape.absarc(0, 0, radius - 0.75, arcLen, 0, true);
    const capGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 0.45, bevelEnabled: false, curveSegments: 44 });
    capGeo.rotateX(-Math.PI / 2);
    const capMesh = new THREE.Mesh(capGeo, capMat);
    // Ajustar rotación para empatar con CylinderGeometry thetaStart
    capMesh.rotation.y = startAngle - Math.PI / 2;
    capMesh.position.y = height - 0.1;

    const wrap = new THREE.Group();
    wrap.add(outer, inner, capMesh);
    return wrap;
  };

  // En CylinderGeometry: theta=0 es +Z, theta=PI/2 es +X, theta=PI es -Z, theta=3PI/2 es -X.
  // Cuadrante Desierto NE (+X, -Z): theta in [PI/2, PI]
  perimeterGroup.add(makeCurvedWall(Math.PI * 0.5, Math.PI * 0.5, 8.2, warmWallMat));
  // Cuadrante Tundra NW (-X, -Z): theta in [PI, 3PI/2]
  perimeterGroup.add(makeCurvedWall(Math.PI, Math.PI * 0.5, 8.2, concreteMat));

  // Antepecho panorámico bajo en la mitad sur (Selva SW y Otoño SE) para no obstruir la cámara inicial
  const lowCurbMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.7, metalness: 0.2 });
  perimeterGroup.add(makeCurvedWall(-Math.PI * 0.5, Math.PI, 1.35, lowCurbMat));

  group.add(perimeterGroup);

  enableShadows(group);
  tagInteractive(group, WALL_METADATA);

  return {
    group,
    update(delta) {
      turbines.forEach((rotor, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        rotor.rotation.z += dir * 1.9 * delta;
      });
    },
    setNightBoost(mult) {
      tunnelLights.forEach((mat) => {
        mat.emissiveIntensity = 1.05 * mult;
      });
    },
  };
}
