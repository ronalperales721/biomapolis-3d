import * as THREE from 'three';
import { enableShadows } from '../utils/geometryHelpers.js';

/**
 * Construye la plataforma circular estratificada del diorama urbano (radio R = 50 u).
 * Su cara superior se sitúa en y = -0.85 para quedar siempre por debajo del cauce del río,
 * el fondo del oasis y el lago congelado, evitando cualquier solapamiento visual.
 */
export function createPlatformBase() {
  const group = new THREE.Group();
  group.name = 'platformBase';

  // Faldón perimetral del borde del disco (y = -0.05 a -1.05) para cerrar los bordes exteriores de los terrenos
  const rimSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(50.35, 50.28, 1.0, 96, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x6f5b47, roughness: 0.92 })
  );
  rimSkirt.position.y = -0.55;
  group.add(rimSkirt);

  // Estrato superior de soporte bajo los terrenos (y = -0.85 a -2.25)
  const upperCrust = new THREE.Mesh(
    new THREE.CylinderGeometry(50.28, 50.0, 1.4, 96),
    new THREE.MeshStandardMaterial({ color: 0x6b5845, roughness: 0.92 })
  );
  upperCrust.position.y = -1.55;
  group.add(upperCrust);

  // Estrato medio de roca sedimentaria (y = -2.25 a -4.15)
  const midStratum = new THREE.Mesh(
    new THREE.CylinderGeometry(50.0, 49.2, 1.9, 96),
    new THREE.MeshStandardMaterial({ color: 0x8f7458, roughness: 0.9 })
  );
  midStratum.position.y = -3.2;
  group.add(midStratum);

  // Estrato inferior rocoso oscuro (y = -4.15 a -6.35)
  const deepRock = new THREE.Mesh(
    new THREE.CylinderGeometry(49.2, 47.4, 2.2, 96),
    new THREE.MeshStandardMaterial({ color: 0x4b423b, roughness: 0.95 })
  );
  deepRock.position.y = -5.25;
  group.add(deepRock);

  // Anillo arquitectónico perimetral de remate a nivel del borde superior
  const rimBevel = new THREE.Mesh(
    new THREE.TorusGeometry(50.25, 0.38, 12, 96),
    new THREE.MeshStandardMaterial({ color: 0x8b95a2, metalness: 0.35, roughness: 0.55 })
  );
  rimBevel.rotation.x = Math.PI / 2;
  rimBevel.position.y = -0.08;
  group.add(rimBevel);

  return enableShadows(group, false, true);
}
