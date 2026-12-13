import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraPreset, Wgs84Point } from '../config/tilesetConfig';
import type { GeoCoordinateSystem } from '../geo/geoCoord';

interface FlightState {
  active: boolean;
  elapsed: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
}

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private readonly geo: GeoCoordinateSystem;
  private readonly keys = new Set<string>();
  private readonly velocity = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly moveDelta = new THREE.Vector3();

  private readonly flight: FlightState = {
    active: false,
    elapsed: 0,
    duration: 1.25,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  };

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onPointerStartBound: () => void;
  private readonly onPresetChanged?: (presetId: string | null) => void;

  constructor(options: {
    camera: THREE.PerspectiveCamera;
    domElement: HTMLElement;
    geo: GeoCoordinateSystem;
    initialPreset: CameraPreset;
    onPresetChanged?: (presetId: string | null) => void;
  }) {
    this.camera = options.camera;
    this.geo = options.geo;
    this.onPresetChanged = options.onPresetChanged;

    this.controls = new OrbitControls(this.camera, options.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.screenSpacePanning = false;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 24000;
    this.controls.zoomSpeed = 1.1;
    this.controls.rotateSpeed = 0.75;
    this.controls.panSpeed = 0.85;

    // Set initial pose strictly from WGS84 preset coordinates
    this.jumpImmediate(options.initialPreset);

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.keys.clear();
    this.onPointerStartBound = () => {
      if (this.flight.active) {
        this.flight.active = false;
      }
      this.onPresetChanged?.(null);
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    this.controls.addEventListener('start', this.onPointerStartBound);
  }

  jumpImmediate(preset: CameraPreset): void {
    const camPos = this.geo.wgs84ToScene(preset.camera);
    const targetPos = this.geo.wgs84ToScene(preset.target);
    this.camera.position.copy(camPos);
    this.controls.target.copy(targetPos);
    this.camera.lookAt(targetPos);
    this.controls.update();
    this.flight.active = false;
    this.updateDynamicClipPlanes();
    this.onPresetChanged?.(preset.id);
  }

  flyToPreset(preset: CameraPreset): void {
    this.flight.active = true;
    this.flight.elapsed = 0;
    this.flight.duration = 1.25;
    this.flight.startPos.copy(this.camera.position);
    this.flight.startTarget.copy(this.controls.target);
    this.geo.wgs84ToScene(preset.camera, this.flight.endPos);
    this.geo.wgs84ToScene(preset.target, this.flight.endTarget);
    this.velocity.set(0, 0, 0);
    this.onPresetChanged?.(preset.id);
  }

  update(dtSec: number): void {
    const clampedDt = Math.min(dtSec, 0.1);

    if (this.flight.active) {
      this.flight.elapsed += clampedDt;
      const t = Math.min(1, this.flight.elapsed / this.flight.duration);
      // Cubic ease-in-out
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.flight.startPos, this.flight.endPos, ease);
      this.controls.target.lerpVectors(this.flight.startTarget, this.flight.endTarget, ease);

      if (t >= 1) {
        this.flight.active = false;
      }
    } else {
      this.applyKeyboardFlight(clampedDt);
    }

    this.controls.update();
    this.updateDynamicClipPlanes();
  }

  /**
   * Scales camera near/far planes with altitude above the local datum ground plane (y = 0)
   * to maximize depth-buffer precision close to buildings while keeping distant skyline & sky unclipped.
   */
  updateDynamicClipPlanes(): void {
    const altAboveGround = Math.max(5, this.camera.position.y);
    const nextNear = THREE.MathUtils.clamp(altAboveGround * 0.015, 0.75, 220);
    const nextFar = THREE.MathUtils.clamp(altAboveGround * 14 + 24000, 24000, 96000);

    if (
      Math.abs(this.camera.near - nextNear) > 0.05 ||
      Math.abs(this.camera.far - nextFar) > 10
    ) {
      this.camera.near = nextNear;
      this.camera.far = nextFar;
      this.camera.updateProjectionMatrix();
    }
  }

  getCameraWgs84(): Wgs84Point {
    return this.geo.sceneToWgs84(this.camera.position);
  }

  getFocusPoint(): THREE.Vector3 {
    return this.controls.target;
  }

  private applyKeyboardFlight(dt: number): void {
    const moveForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const moveRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const moveUp =
      (this.keys.has('KeyE') || this.keys.has('Space') ? 1 : 0) -
      (this.keys.has('KeyQ') || this.keys.has('KeyC') ? 1 : 0);

    const hasInput = moveForward !== 0 || moveRight !== 0 || moveUp !== 0;
    if (hasInput) {
      this.onPresetChanged?.(null);
    }

    // Scale speed gently with altitude so street-level and skyline flight both feel responsive
    const baseSpeed = THREE.MathUtils.clamp(this.camera.position.y * 0.9, 140, 1800);
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 2.6 : 1.0;
    const targetSpeed = baseSpeed * boost;

    this.camera.getWorldDirection(this.forward);
    this.forward.y = 0;
    if (this.forward.lengthSq() > 1e-6) {
      this.forward.normalize();
    } else {
      this.forward.set(0, 0, -1);
    }
    this.right.crossVectors(this.forward, this.up).normalize();

    this.moveDelta.set(0, 0, 0);
    if (moveForward !== 0) this.moveDelta.addScaledVector(this.forward, moveForward);
    if (moveRight !== 0) this.moveDelta.addScaledVector(this.right, moveRight);
    if (moveUp !== 0) this.moveDelta.y += moveUp;

    if (this.moveDelta.lengthSq() > 0) {
      this.moveDelta.normalize().multiplyScalar(targetSpeed);
    }

    const damping = 1 - Math.exp(-10 * dt);
    this.velocity.lerp(this.moveDelta, damping);

    if (this.velocity.lengthSq() > 1e-3) {
      const step = this.velocity.clone().multiplyScalar(dt);
      // Prevent sinking below datum ground plane
      if (this.camera.position.y + step.y < 12) {
        step.y = Math.max(0, 12 - this.camera.position.y);
        if (this.velocity.y < 0) this.velocity.y = 0;
      }
      this.camera.position.add(step);
      this.controls.target.add(step);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(
        e.code
      )
    ) {
      if (e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
      if (this.flight.active && e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') {
        this.flight.active = false;
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.controls.removeEventListener('start', this.onPointerStartBound);
    this.controls.dispose();
  }
}
