import type { CameraPreset, Wgs84Point } from '../config/tilesetConfig';
import type { TilesetStatus } from '../tiles/tilesetManager';

export interface HudController {
  setActivePreset: (presetId: string | null) => void;
  updateTelemetry: (params: {
    fps: number;
    coords: Wgs84Point;
    nearClip: number;
    farClip: number;
    tilesStatus: TilesetStatus;
  }) => void;
  dispose: () => void;
}

export function createHud(options: {
  container: HTMLElement;
  presets: readonly CameraPreset[];
  initialPresetId: string;
  initialErrorTarget: number;
  onSelectPreset: (preset: CameraPreset) => void;
  onErrorTargetChange: (errorTarget: number) => void;
}): HudController {
  const root = document.createElement('div');
  root.className = 'hud-overlay';

  root.innerHTML = `
    <header class="hud-top">
      <div class="hud-brand">
        <div class="hud-title-row">
          <span class="hud-dot" id="hud-status-dot"></span>
          <span class="hud-title">TOKYO // 3D SIM</span>
          <span class="hud-badge" id="hud-source-badge">PLATEAU</span>
        </div>
        <div class="hud-subtitle" id="hud-source-detail">Initializing tileset...</div>
        <label class="hud-lod-control" for="hud-lod-slider">
          <span class="hud-lod-label">LOD ERROR</span>
          <input
            id="hud-lod-slider"
            class="hud-lod-slider"
            type="range"
            min="2"
            max="48"
            step="1"
            value="${options.initialErrorTarget}"
          />
          <span class="hud-lod-value" id="hud-lod-value">${options.initialErrorTarget}px</span>
        </label>
      </div>

      <div class="hud-telemetry" aria-label="Telemetry readout">
        <div class="hud-stat">
          <span class="hud-stat-label">FPS</span>
          <span class="hud-stat-value" id="hud-fps">--</span>
        </div>
        <div class="hud-divider"></div>
        <div class="hud-stat">
          <span class="hud-stat-label">LAT</span>
          <span class="hud-stat-value" id="hud-lat">--</span>
        </div>
        <div class="hud-stat">
          <span class="hud-stat-label">LON</span>
          <span class="hud-stat-value" id="hud-lon">--</span>
        </div>
        <div class="hud-stat">
          <span class="hud-stat-label">ALT</span>
          <span class="hud-stat-value" id="hud-alt">--</span>
        </div>
        <div class="hud-divider"></div>
        <div class="hud-stat">
          <span class="hud-stat-label">CLIP</span>
          <span class="hud-stat-value" id="hud-clip">--</span>
        </div>
      </div>
    </header>

    <footer class="hud-bottom">
      <nav class="hud-presets" aria-label="Quick-jump Tokyo landmarks"></nav>
      <div class="hud-controls-hint">
        <span>Drag: Orbit</span>
        <span>Right-Drag: Pan</span>
        <span>Scroll: Zoom</span>
        <span>WASD / QE: Fly</span>
        <span>Shift: Boost</span>
      </div>
    </footer>
  `;

  options.container.appendChild(root);

  const presetsNav = root.querySelector('.hud-presets') as HTMLElement;
  const statusDot = root.querySelector('#hud-status-dot') as HTMLElement;
  const sourceBadge = root.querySelector('#hud-source-badge') as HTMLElement;
  const sourceDetail = root.querySelector('#hud-source-detail') as HTMLElement;
  const lodSlider = root.querySelector('#hud-lod-slider') as HTMLInputElement;
  const lodValueEl = root.querySelector('#hud-lod-value') as HTMLElement;
  const fpsEl = root.querySelector('#hud-fps') as HTMLElement;
  const latEl = root.querySelector('#hud-lat') as HTMLElement;
  const lonEl = root.querySelector('#hud-lon') as HTMLElement;
  const altEl = root.querySelector('#hud-alt') as HTMLElement;
  const clipEl = root.querySelector('#hud-clip') as HTMLElement;

  const onSliderInput = () => {
    const val = Number(lodSlider.value);
    lodValueEl.textContent = `${val}px`;
    options.onErrorTargetChange(val);
  };
  lodSlider.addEventListener('input', onSliderInput);

  const buttons = new Map<string, HTMLButtonElement>();

  for (const preset of options.presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-preset-btn';
    btn.dataset.presetId = preset.id;
    btn.textContent = preset.shortLabel;
    btn.title = `${preset.label} (${preset.target.lat.toFixed(4)}°, ${preset.target.lon.toFixed(4)}°)`;
    btn.addEventListener('click', () => options.onSelectPreset(preset));
    presetsNav.appendChild(btn);
    buttons.set(preset.id, btn);
  }

  function setActivePreset(presetId: string | null): void {
    for (const [id, btn] of buttons) {
      btn.classList.toggle('is-active', id === presetId);
    }
  }

  setActivePreset(options.initialPresetId);

  function updateTelemetry(params: {
    fps: number;
    coords: Wgs84Point;
    nearClip: number;
    farClip: number;
    tilesStatus: TilesetStatus;
  }): void {
    fpsEl.textContent = `${Math.round(params.fps)}`;
    latEl.textContent = `${params.coords.lat.toFixed(5)}°`;
    lonEl.textContent = `${params.coords.lon.toFixed(5)}°`;
    altEl.textContent = `${Math.round(params.coords.altitude)}m`;
    const nearStr = params.nearClip < 10 ? params.nearClip.toFixed(1) : `${Math.round(params.nearClip)}`;
    const farKm = (params.farClip / 1000).toFixed(1);
    clipEl.textContent = `${nearStr}m/${farKm}km`;

    const st = params.tilesStatus;
    statusDot.dataset.mode = st.mode;

    if (st.mode === 'osm-fallback') {
      sourceBadge.textContent = 'OSM FALLBACK';
      sourceDetail.textContent = `${st.label} · ${st.loadedModels} objects`;
    } else if (st.mode === 'google') {
      sourceBadge.textContent = 'GOOGLE 3D';
      sourceDetail.textContent = `${st.activeTiles} active · ${st.downloading} queued`;
    } else if (st.mode === 'plateau') {
      sourceBadge.textContent = 'PLATEAU 3D';
      sourceDetail.textContent = `Tokyo 23 Wards · ${st.activeTiles} active · ${st.loadedModels} tiles`;
    } else {
      sourceBadge.textContent = 'STREAMING';
      sourceDetail.textContent = `${st.label} · ${st.downloading} downloading`;
    }
  }

  function dispose(): void {
    lodSlider.removeEventListener('input', onSliderInput);
    root.remove();
  }

  return {
    setActivePreset,
    updateTelemetry,
    dispose,
  };
}
