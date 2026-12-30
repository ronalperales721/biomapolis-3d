import * as THREE from 'three';

/**
 * Sistema de selección mediante THREE.Raycaster con:
 *  - Tooltip flotante discreto al pasar el cursor (hover)
 *  - Resaltado emisivo temporal al hacer clic sobre un hito o bioma (sin corromper materiales compartidos)
 *  - Selección granular de hitos (iglú, pirámide, oasis, cascada, casas-árbol, molino, torre, monorriel)
 */
export function createRaycasterInteraction(camera, domElement, targetGroup, onSelect) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltipEl = document.getElementById('hover-tooltip');

  let downX = 0;
  let downY = 0;

  // Estado del resaltado emisivo temporal sobre la malla seleccionada
  let highlightedMesh = null;
  let originalMat = null;
  let clonedMat = null;
  let highlightTimer = 0;

  function clearHighlight() {
    if (highlightedMesh && originalMat) {
      highlightedMesh.material = originalMat;
    }
    if (clonedMat) {
      clonedMat.dispose();
    }
    highlightedMesh = null;
    originalMat = null;
    clonedMat = null;
    highlightTimer = 0;
  }

  function applyHighlight(mesh) {
    clearHighlight();
    if (!mesh || !mesh.material || Array.isArray(mesh.material)) return;
    if (!('emissive' in mesh.material)) return;

    highlightedMesh = mesh;
    originalMat = mesh.material;
    clonedMat = originalMat.clone();
    clonedMat.emissive = new THREE.Color(0x38bdf8);
    clonedMat.emissiveIntensity = 0.55;
    mesh.material = clonedMat;
    highlightTimer = 1.4;
  }

  function updatePointer(event) {
    const rect = domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickInteractive(event) {
    updatePointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(targetGroup.children, true);
    for (const hit of hits) {
      if (hit.object.userData && hit.object.userData.biomeId) {
        return { object: hit.object, meta: hit.object.userData };
      }
    }
    return null;
  }

  const onPointerDown = (e) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerMove = (e) => {
    const res = pickInteractive(e);
    domElement.style.cursor = res ? 'pointer' : 'grab';

    if (tooltipEl) {
      if (res && res.meta.title) {
        tooltipEl.textContent = res.meta.title;
        tooltipEl.style.left = `${e.clientX + 14}px`;
        tooltipEl.style.top = `${e.clientY - 12}px`;
        tooltipEl.classList.remove('hidden');
      } else {
        tooltipEl.classList.add('hidden');
      }
    }
  };

  const onPointerLeave = () => {
    if (tooltipEl) tooltipEl.classList.add('hidden');
  };

  const onPointerUp = (e) => {
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (moved > 6) return;

    const res = pickInteractive(e);
    if (res && onSelect) {
      applyHighlight(res.object);
      onSelect(res.meta);
    }
  };

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerleave', onPointerLeave);
  domElement.addEventListener('pointerup', onPointerUp);

  return {
    update(delta) {
      if (highlightTimer > 0 && clonedMat) {
        highlightTimer -= delta;
        clonedMat.emissiveIntensity = Math.max(0, (highlightTimer / 1.4) * 0.65);
        if (highlightTimer <= 0) {
          clearHighlight();
        }
      }
    },
    dispose() {
      clearHighlight();
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerleave', onPointerLeave);
      domElement.removeEventListener('pointerup', onPointerUp);
    },
  };
}
