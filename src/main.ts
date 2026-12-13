import './style.css';
import * as THREE from 'three';
import { LANDMARKS, ORIGIN_COORDS } from './config/tilesetConfig';
import { GeoCoordinateSystem } from './geo/geoCoord';
import { createSimulationEnvironment } from './scene/environment';
import { TilesetManager } from './tiles/tilesetManager';
import { CameraController } from './controls/cameraController';
import { createHud } from './ui/hud';

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('Missing #app container element');
  }

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  app.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    48,
    window.innerWidth / window.innerHeight,
    2,
    60000
  );

  const geo = new GeoCoordinateSystem(ORIGIN_COORDS);
  const env = createSimulationEnvironment(geo);

  let hud: ReturnType<typeof createHud>;

  const cameraController = new CameraController({
    camera,
    domElement: renderer.domElement,
    geo,
    initialPreset: LANDMARKS[0],
    onPresetChanged: (presetId) => {
      hud?.setActivePreset(presetId);
    },
  });

  const INITIAL_ERROR_TARGET = 12;

  const tilesManager = new TilesetManager({
    scene: env.scene,
    camera,
    renderer,
    geo,
    materials: env.materials,
    initialErrorTarget: INITIAL_ERROR_TARGET,
  });
  env.setArchitecturalStyleEnabled(
    tilesManager.getSourceConfig().styleMode === 'architectural'
  );
  tilesManager.init();

  hud = createHud({
    container: app,
    presets: LANDMARKS,
    initialPresetId: LANDMARKS[0].id,
    initialErrorTarget: INITIAL_ERROR_TARGET,
    onSelectPreset: (preset) => {
      cameraController.flyToPreset(preset);
      tilesManager.notifyFocusChanged(preset.target);
    },
    onErrorTargetChange: (errorTarget) => {
      tilesManager.setErrorTarget(errorTarget);
    },
  });

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    tilesManager.onResize();
  };
  window.addEventListener('resize', onResize);

  let prevTime = performance.now();
  let elapsedSec = 0;
  let frameCount = 0;
  let fpsAccumulator = 0;
  let currentFps = 60;
  let hudTimer = 0;
  let rafId = 0;

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - prevTime) / 1000, 0.1);
    prevTime = now;
    elapsedSec += dt;

    frameCount++;
    fpsAccumulator += dt;
    hudTimer += dt;
    if (fpsAccumulator >= 0.5) {
      currentFps = frameCount / fpsAccumulator;
      frameCount = 0;
      fpsAccumulator = 0;
    }

    cameraController.update(dt);
    env.updateShadowFocus(cameraController.getFocusPoint(), camera);
    env.updateLandmarkMarkers(elapsedSec);
    tilesManager.update();

    if (hudTimer >= 0.12) {
      hudTimer = 0;
      hud.updateTelemetry({
        fps: currentFps,
        coords: cameraController.getCameraWgs84(),
        nearClip: camera.near,
        farClip: camera.far,
        tilesStatus: tilesManager.getStatus(),
      });
    }

    renderer.render(env.scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    cameraController.dispose();
    tilesManager.dispose();
    hud.dispose();
    env.dispose();
    renderer.dispose();
  });
}

bootstrap();
