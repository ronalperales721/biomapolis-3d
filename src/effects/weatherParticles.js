import * as THREE from 'three';
import { createSeededRandom } from '../utils/mathNoise.js';

/**
 * Crea 4 sistemas independientes de partículas climáticas (THREE.Points),
 * acotados estrictamente a los límites radiales y angulares de su cuadrante:
 *   1. Tundra (-X, -Z): nieve cayendo lentamente con deriva suave
 *   2. Desierto (+X, -Z): polvo y arena eólica desplazándose horizontalmente
 *   3. Selva (-X, +Z): lluvia tropical fina + luciérnagas doradas suaves
 *   4. Valle Otoñal (+X, +Z): hojas secas multicolores descendiendo en espiral
 */
export function createWeatherParticles(particleTextures) {
  const group = new THREE.Group();
  group.name = 'weatherParticlesGroup';

  const rand = createSeededRandom(9021);

  /** Genera un punto aleatorio dentro del sector circular de un cuadrante */
  function sampleQuadrantPoint(signX, signZ, minR = 13.5, maxR = 46.5, minY = 0.8, maxY = 18.0) {
    // Evitar proximidad a los muros divisorios manteniendo margen de 3.2 u
    for (let tries = 0; tries < 20; tries++) {
      const r = Math.sqrt(minR * minR + rand() * (maxR * maxR - minR * minR));
      const a = 0.08 + rand() * (Math.PI / 2 - 0.16);
      const x = signX * r * Math.cos(a);
      const z = signZ * r * Math.sin(a);
      if (Math.abs(x) > 3.2 && Math.abs(z) > 3.2) {
        return { x, y: minY + rand() * (maxY - minY), z };
      }
    }
    return { x: signX * 24, y: minY + rand() * (maxY - minY), z: signZ * 24 };
  }

  function makeSystem({ count, signX, signZ, texture, size, color, vertexColors = null, opacity = 0.85, maxY = 18.5 }) {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    let colors = null;
    if (vertexColors) {
      colors = new Float32Array(count * 3);
    }

    for (let i = 0; i < count; i++) {
      const p = sampleQuadrantPoint(signX, signZ, 13.0, 46.5, 0.8, maxY);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      phases[i] = rand() * Math.PI * 2;

      if (vertexColors) {
        const c = new THREE.Color(vertexColors[i % vertexColors.length]);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    if (colors) {
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }

    const mat = new THREE.PointsMaterial({
      size,
      map: texture,
      color: vertexColors ? 0xffffff : color,
      vertexColors: Boolean(vertexColors),
      transparent: true,
      opacity,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geo, mat);
    group.add(points);
    return { points, geo, phases, signX, signZ, maxY };
  }

  const snow = makeSystem({
    count: 420,
    signX: -1,
    signZ: -1,
    texture: particleTextures.snow,
    size: 0.72,
    color: 0xffffff,
    opacity: 0.88,
    maxY: 20,
  });

  const sand = makeSystem({
    count: 260,
    signX: 1,
    signZ: -1,
    texture: particleTextures.sand,
    size: 1.05,
    color: 0xf4c97d,
    opacity: 0.42,
    maxY: 11,
  });

  const rain = makeSystem({
    count: 420,
    signX: -1,
    signZ: 1,
    texture: particleTextures.rain,
    size: 1.05,
    color: 0xcff5ff,
    opacity: 0.62,
    maxY: 19,
  });

  const leaves = makeSystem({
    count: 280,
    signX: 1,
    signZ: 1,
    texture: particleTextures.leaf,
    size: 0.92,
    color: 0xffffff,
    vertexColors: [0xdc2626, 0xea580c, 0xf59e0b, 0xb91c1c, 0xd97706],
    opacity: 0.92,
    maxY: 17,
  });

  function keepInsideQuadrant(pos, idx, sys, newY) {
    let x = pos.getX(idx);
    let z = pos.getZ(idx);
    const r = Math.hypot(x, z);
    const wrongSide = x * sys.signX < 3.0 || z * sys.signZ < 3.0 || r < 12.6 || r > 47.0;
    if (wrongSide || newY < 0.4) {
      const fresh = sampleQuadrantPoint(sys.signX, sys.signZ, 13.0, 46.2, sys.maxY * 0.78, sys.maxY);
      pos.setXYZ(idx, fresh.x, newY < 0.4 ? fresh.y : pos.getY(idx), fresh.z);
    } else {
      pos.setY(idx, newY);
    }
  }

  return {
    group,
    setVisible(visible) {
      group.visible = visible;
    },
    update(delta, elapsed) {
      if (!group.visible) return;

      // 1. Nieve suave en Tundra
      const sPos = snow.geo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const ph = snow.phases[i];
        const nx = sPos.getX(i) + Math.sin(elapsed * 0.9 + ph) * 0.55 * delta;
        const nz = sPos.getZ(i) + Math.cos(elapsed * 0.8 + ph) * 0.55 * delta;
        sPos.setX(i, nx);
        sPos.setZ(i, nz);
        keepInsideQuadrant(sPos, i, snow, sPos.getY(i) - 2.2 * delta);
      }
      sPos.needsUpdate = true;

      // 2. Arena impulsada por el viento en Desierto
      const dPos = sand.geo.attributes.position;
      for (let i = 0; i < dPos.count; i++) {
        const ph = sand.phases[i];
        const nx = dPos.getX(i) + (4.2 + Math.sin(ph) * 1.2) * delta;
        const nz = dPos.getZ(i) + Math.cos(elapsed * 1.4 + ph) * 1.1 * delta;
        const ny = dPos.getY(i) + Math.sin(elapsed * 2.2 + ph) * 0.45 * delta;
        dPos.setXYZ(i, nx, Math.max(0.8, Math.min(sand.maxY, ny)), nz);
        if (Math.hypot(nx, nz) > 46.8 || nx < 3.0 || nz > -3.0) {
          const fresh = sampleQuadrantPoint(1, -1, 13.0, 32.0, 1.0, 9.5);
          dPos.setXYZ(i, fresh.x, fresh.y, fresh.z);
        }
      }
      dPos.needsUpdate = true;

      // 3. Lluvia fina vertical en Selva
      const rPos = rain.geo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        keepInsideQuadrant(rPos, i, rain, rPos.getY(i) - 10.5 * delta);
      }
      rPos.needsUpdate = true;

      // 4. Hojas secas cayendo en espiral en Valle Otoñal
      const lPos = leaves.geo.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        const ph = leaves.phases[i];
        const nx = lPos.getX(i) + Math.sin(elapsed * 1.6 + ph) * 1.35 * delta;
        const nz = lPos.getZ(i) + Math.cos(elapsed * 1.3 + ph) * 1.15 * delta;
        lPos.setX(i, nx);
        lPos.setZ(i, nz);
        keepInsideQuadrant(lPos, i, leaves, lPos.getY(i) - 1.95 * delta);
      }
      lPos.needsUpdate = true;
    },
  };
}
