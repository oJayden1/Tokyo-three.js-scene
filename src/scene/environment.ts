import * as THREE from 'three';
import { LANDMARKS, ORIGIN_COORDS } from '../config/tilesetConfig';
import type { GeoCoordinateSystem } from '../geo/geoCoord';

export interface ArchitecturalMaterials {
  building: THREE.MeshStandardMaterial;
  edge: THREE.LineBasicMaterial;
  fallbackTower: THREE.MeshStandardMaterial;
}

export interface SimulationEnvironment {
  scene: THREE.Scene;
  sunLight: THREE.DirectionalLight;
  materials: ArchitecturalMaterials;
  updateShadowFocus: (focusPoint: THREE.Vector3, camera?: THREE.PerspectiveCamera) => void;
  updateLandmarkMarkers: (elapsedSec: number) => void;
  setArchitecturalStyleEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

const SKY_TOP_COLOR = new THREE.Color('#070d18');
const SKY_MID_COLOR = new THREE.Color('#111d30');
const SKY_HORIZON_COLOR = new THREE.Color('#1d2c42');

export function createSimulationEnvironment(
  geo: GeoCoordinateSystem
): SimulationEnvironment {
  const scene = new THREE.Scene();
  scene.background = SKY_HORIZON_COLOR.clone();
  scene.fog = new THREE.FogExp2(SKY_HORIZON_COLOR.getHex(), 0.000115);

  // Dark gradient sky dome (unit sphere scaled dynamically inside camera.far)
  const skyGeo = new THREE.SphereGeometry(1, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: SKY_TOP_COLOR },
      uMidColor: { value: SKY_MID_COLOR },
      uHorizonColor: { value: SKY_HORIZON_COLOR },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDirection;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDirection = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDirection;
      void main() {
        float h = clamp(vWorldDirection.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        col = mix(col, uTopColor, smoothstep(0.20, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.scale.setScalar(20000);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // Architectural lighting rig: warm-neutral afternoon sun + cool sky fill + rim light
  const hemiLight = new THREE.HemisphereLight(0x9ac2f0, 0x1e2938, 1.25);
  scene.add(hemiLight);

  const sunOffset = new THREE.Vector3(-1200, 1650, -900);
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 3.1);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 100;
  sunLight.shadow.camera.far = 5200;
  const shadowExtent = 1350;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.05;
  sunLight.shadow.radius = 2.4;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x6394cf, 0.85);
  rimLight.position.set(1400, 700, 1200);
  scene.add(rimLight);

  // Local datum ground plane positioned from WGS84 origin datum
  const datumPos = geo.wgs84ToScene(ORIGIN_COORDS);
  const groundGeo = new THREE.CircleGeometry(45000, 96);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x0d1520,
    roughness: 0.94,
    metalness: 0.08,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.copy(datumPos);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Subtle architectural datum grid (200m spacing)
  const grid = new THREE.GridHelper(28000, 140, 0x2d4360, 0x1b283a);
  grid.position.copy(datumPos).add(new THREE.Vector3(0, 0.15, 0));
  const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMaterials) {
    m.transparent = true;
    m.opacity = 0.42;
    m.depthWrite = false;
  }
  scene.add(grid);

  // Shared architectural simulation materials
  const materials: ArchitecturalMaterials = {
    building: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.82,
      metalness: 0.14,
    }),
    edge: new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    fallbackTower: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      metalness: 0.25,
    }),
  };

  // Subtle vertical WGS84 landmark beacons (positioned via Ellipsoid/Reorientation)
  const beaconGroup = new THREE.Group();
  const beaconRings: THREE.Mesh[] = [];
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 260, 0),
  ]);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const ringGeo = new THREE.RingGeometry(18, 25, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  for (const lm of LANDMARKS) {
    const pos = geo.wgs84ToScene({
      lat: lm.target.lat,
      lon: lm.target.lon,
      altitude: ORIGIN_COORDS.altitude + 2,
    });
    const marker = new THREE.Group();
    marker.position.copy(pos);

    const stem = new THREE.Line(lineGeo, lineMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 1.5;
    marker.add(stem, ring);
    beaconGroup.add(marker);
    beaconRings.push(ring);
  }
  scene.add(beaconGroup);

  // Snap shadow frustum to texels around focus point to keep soft shadows sharp and jitter-free
  const texelWorldSize = (shadowExtent * 2) / 2048;
  const snappedFocus = new THREE.Vector3();

  function updateShadowFocus(focusPoint: THREE.Vector3, camera?: THREE.PerspectiveCamera): void {
    snappedFocus.set(
      Math.round(focusPoint.x / texelWorldSize) * texelWorldSize,
      0,
      Math.round(focusPoint.z / texelWorldSize) * texelWorldSize
    );
    sunLight.target.position.copy(snappedFocus);
    sunLight.position.copy(snappedFocus).add(sunOffset);
    sunLight.target.updateMatrixWorld();

    if (camera) {
      skyDome.position.copy(camera.position);
      skyDome.scale.setScalar(camera.far * 0.85);
    } else {
      skyDome.position.set(focusPoint.x, 0, focusPoint.z);
    }
  }

  function updateLandmarkMarkers(elapsedSec: number): void {
    const pulse = 1 + 0.14 * Math.sin(elapsedSec * 2.2);
    for (const ring of beaconRings) {
      ring.scale.set(pulse, 1, pulse);
    }
  }

  function setArchitecturalStyleEnabled(enabled: boolean): void {
    grid.visible = enabled;
    groundMesh.visible = enabled;
  }

  function dispose(): void {
    skyGeo.dispose();
    skyMat.dispose();
    groundGeo.dispose();
    groundMat.dispose();
    grid.dispose();
    lineGeo.dispose();
    lineMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    materials.building.dispose();
    materials.edge.dispose();
    materials.fallbackTower.dispose();
  }

  return {
    scene,
    sunLight,
    materials,
    updateShadowFocus,
    updateLandmarkMarkers,
    setArchitecturalStyleEnabled,
    dispose,
  };
}
