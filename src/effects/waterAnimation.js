/**
 * Anima el desplazamiento de coordenadas UV de las texturas de agua (cascada, río y oasis)
 * para simular flujo continuo y espuma descendente.
 */
export function createWaterAnimation({ riverNormal, waterfallMap, oasisNormal }) {
  return {
    update(delta) {
      if (waterfallMap) {
        waterfallMap.offset.y -= 0.72 * delta;
      }
      if (riverNormal) {
        riverNormal.offset.y -= 0.34 * delta;
        riverNormal.offset.x += 0.06 * delta;
      }
      if (oasisNormal) {
        oasisNormal.offset.x += 0.08 * delta;
        oasisNormal.offset.y += 0.05 * delta;
      }
    },
  };
}
