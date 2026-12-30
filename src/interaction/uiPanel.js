/**
 * Conecta los controles HTML/CSS del HUD compacto con el estado de la escena Three.js:
 * vistas [0]–[5], ciclo Día/Atardecer/Noche, velocidad, pausa, partículas, sombras,
 * Bloom, audio ambiental, helpers de diagnóstico, wireframe, ficha Raycaster y FPS/DC.
 */
export function createUIPanel(handlers) {
  const panelBody = document.getElementById('hud-panel-body');
  const btnTogglePanel = document.getElementById('btn-toggle-panel');
  const biomeButtons = document.querySelectorAll('.biome-btn');
  const lightButtons = document.querySelectorAll('.seg-btn');
  const speedSlider = document.getElementById('speed-slider');
  const speedValue = document.getElementById('speed-value');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');
  const chkParticles = document.getElementById('chk-particles');
  const chkShadows = document.getElementById('chk-shadows');
  const chkBloom = document.getElementById('chk-bloom');
  const chkAudio = document.getElementById('chk-audio');
  const chkHelpers = document.getElementById('chk-helpers');
  const chkWireframe = document.getElementById('chk-wireframe');
  const perfPill = document.getElementById('perf-pill');

  // Ficha Raycaster
  const infoCard = document.getElementById('info-card');
  const infoTag = document.getElementById('info-tag');
  const infoTitle = document.getElementById('info-title');
  const infoDesc = document.getElementById('info-desc');
  const infoClimate = document.getElementById('info-climate');
  const infoGeo = document.getElementById('info-geo');
  const infoMat = document.getElementById('info-mat');
  const btnCloseInfo = document.getElementById('btn-close-info');
  const btnFocusSelected = document.getElementById('btn-focus-selected');

  let selectedPreset = 'overview';

  btnTogglePanel.addEventListener('click', () => {
    const collapsed = panelBody.classList.toggle('collapsed');
    btnTogglePanel.textContent = collapsed ? '+' : '−';
  });

  function setActiveBiomeButton(viewKey) {
    biomeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewKey);
    });
  }

  function setActiveLightButton(mode) {
    lightButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.light === mode);
    });
  }

  biomeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.view;
      setActiveBiomeButton(key);
      handlers.onSelectView(key);
    });
  });

  lightButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.light;
      setActiveLightButton(mode);
      handlers.onSelectLight(mode);
    });
  });

  speedSlider.addEventListener('input', () => {
    const val = parseFloat(speedSlider.value);
    speedValue.textContent = `${val.toFixed(1)}×`;
    handlers.onSpeedChange(val);
  });

  btnPause.addEventListener('click', () => handlers.onTogglePause());
  btnReset.addEventListener('click', () => {
    setActiveBiomeButton('overview');
    handlers.onSelectView('overview');
  });

  chkParticles.addEventListener('change', () => handlers.onToggleParticles(chkParticles.checked));
  chkShadows.addEventListener('change', () => handlers.onToggleShadows(chkShadows.checked));
  chkBloom.addEventListener('change', () => handlers.onToggleBloom(chkBloom.checked));
  chkAudio.addEventListener('change', () => handlers.onToggleAudio(chkAudio.checked));
  chkHelpers.addEventListener('change', () => handlers.onToggleHelpers(chkHelpers.checked));
  chkWireframe.addEventListener('change', () => handlers.onToggleWireframe(chkWireframe.checked));

  btnCloseInfo.addEventListener('click', () => {
    infoCard.classList.add('hidden');
  });

  btnFocusSelected.addEventListener('click', () => {
    if (selectedPreset) {
      setActiveBiomeButton(selectedPreset);
      handlers.onSelectView(selectedPreset);
    }
  });

  function showInfoCard(meta) {
    infoTag.textContent = meta.tag || 'ESTRUCTURA 3D';
    infoTitle.textContent = meta.title || 'Elemento';
    infoDesc.textContent = meta.description || '';
    infoClimate.textContent = meta.climate || '—';
    infoGeo.textContent = meta.geometries || '—';
    infoMat.textContent = meta.materials || '—';
    selectedPreset = meta.cameraPreset || 'overview';
    btnFocusSelected.textContent =
      selectedPreset === 'monorail' ? 'Subir al Monorriel [5]' : 'Acercar cámara a esta zona';
    infoCard.classList.remove('hidden');
  }

  function setPausedState(paused) {
    btnPause.textContent = paused ? 'Reanudar [Esp.]' : 'Pausar [Esp.]';
  }

  function setHelpersChecked(checked) {
    chkHelpers.checked = Boolean(checked);
  }

  function updatePerformance(fps, drawCalls) {
    perfPill.textContent = `${fps} FPS • ${drawCalls} DC`;
  }

  return {
    setActiveBiomeButton,
    setActiveLightButton,
    setPausedState,
    setHelpersChecked,
    showInfoCard,
    updatePerformance,
  };
}
