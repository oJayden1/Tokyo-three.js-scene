import * as THREE from 'three';
import { MathUtils } from 'three';
import { TilesRenderer } from '3d-tiles-renderer/three';
import { GLTFExtensionsPlugin, ReorientationPlugin } from '3d-tiles-renderer/three/plugins';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/core/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  buildPlateauCompositeTileset,
  getActiveTilesetSource,
  ORIGIN_COORDS,
  type TilesetSourceConfig,
  type Wgs84Point,
} from '../config/tilesetConfig';
import type { GeoCoordinateSystem } from '../geo/geoCoord';
import type { ArchitecturalMaterials } from '../scene/environment';
import { OsmFallbackLayer } from './osmFallback';

export type TilesetStatusMode = 'loading' | 'plateau' | 'google' | 'osm-fallback';

export interface TilesetStatus {
  mode: TilesetStatusMode;
  label: string;
  activeTiles: number;
  loadedModels: number;
  downloading: number;
}

const NOOP_RAYCAST = () => {};

export class TilesetManager {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly geo: GeoCoordinateSystem;
  private readonly materials: ArchitecturalMaterials;
  private readonly dracoLoader: DRACOLoader;

  private tiles: TilesRenderer | null = null;
  private blobUrl: string | null = null;
  private osmFallback: OsmFallbackLayer | null = null;
  private sourceConfig: TilesetSourceConfig;
  private loadedModels = 0;
  private errorCount = 0;
  private fallbackActive = false;
  private watchdogTimer: number | null = null;
  private lastFocusWgs84: Wgs84Point = ORIGIN_COORDS;
  private errorTarget = 12;

  constructor(options: {
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    geo: GeoCoordinateSystem;
    materials: ArchitecturalMaterials;
    sourceOverride?: TilesetSourceConfig;
    initialErrorTarget?: number;
  }) {
    this.scene = options.scene;
    this.camera = options.camera;
    this.renderer = options.renderer;
    this.geo = options.geo;
    this.materials = options.materials;
    this.sourceConfig = options.sourceOverride ?? getActiveTilesetSource();
    if (typeof options.initialErrorTarget === 'number') {
      this.errorTarget = options.initialErrorTarget;
    }

    this.dracoLoader = new DRACOLoader();
    const isStandaloneFrame =
      window.location.protocol === 'about:' ||
      window.location.protocol === 'file:' ||
      window.location.protocol === 'blob:' ||
      window.location.protocol === 'data:';
    this.dracoLoader.setDecoderPath(
      isStandaloneFrame
        ? 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
        : '/draco/'
    );
  }

  init(): void {
    this.initTilesRenderer(this.sourceConfig);
  }

  getErrorTarget(): number {
    return this.errorTarget;
  }

  setErrorTarget(value: number): void {
    this.errorTarget = THREE.MathUtils.clamp(value, 2, 64);
    if (this.tiles) {
      this.tiles.errorTarget = this.errorTarget;
    }
  }

  getSourceConfig(): TilesetSourceConfig {
    return this.sourceConfig;
  }

  getStatus(): TilesetStatus {
    if (this.fallbackActive) {
      return {
        mode: 'osm-fallback',
        label: 'OSM Overpass Fallback (Extruded WGS84)',
        activeTiles: 0,
        loadedModels: this.osmFallback?.group.children.length ?? 0,
        downloading: 0,
      };
    }

    const tilesWithStats = this.tiles as (TilesRenderer & {
      stats?: { downloading?: number; queued?: number };
    }) | null;
    const activeTiles = tilesWithStats?.activeTiles.size ?? 0;
    const downloading =
      (tilesWithStats?.stats?.downloading ?? 0) + (tilesWithStats?.stats?.queued ?? 0);

    if (this.sourceConfig.kind === 'google-photorealistic') {
      return {
        mode: this.loadedModels > 0 ? 'google' : 'loading',
        label: this.sourceConfig.label,
        activeTiles,
        loadedModels: this.loadedModels,
        downloading,
      };
    }

    return {
      mode: this.loadedModels > 0 ? 'plateau' : 'loading',
      label: this.sourceConfig.label,
      activeTiles,
      loadedModels: this.loadedModels,
      downloading,
    };
  }

  update(): void {
    if (this.tiles && !this.fallbackActive) {
      this.camera.updateMatrixWorld();
      this.tiles.update();
    }
  }

  onResize(): void {
    if (this.tiles) {
      this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
    }
  }

  notifyFocusChanged(point: Wgs84Point): void {
    this.lastFocusWgs84 = point;
    if (this.fallbackActive && this.osmFallback) {
      void this.osmFallback.loadAround(point, 850);
    }
  }

  activateOsmFallback(): void {
    if (this.fallbackActive) return;
    this.fallbackActive = true;
    this.clearWatchdog();

    if (this.tiles) {
      this.scene.remove(this.tiles.group);
      this.tiles.dispose();
      this.tiles = null;
    }
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }

    this.osmFallback = new OsmFallbackLayer(this.geo, this.materials);
    this.scene.add(this.osmFallback.group);
    void this.osmFallback.loadAround(this.lastFocusWgs84, 900);
  }

  private initTilesRenderer(config: TilesetSourceConfig): void {
    let rootUrl: string;
    if (config.kind === 'google-photorealistic' && config.googleRootUrl) {
      rootUrl = config.googleRootUrl;
    } else {
      const composite = buildPlateauCompositeTileset(config.plateauWards);
      const blob = new Blob([JSON.stringify(composite)], { type: 'application/json' });
      this.blobUrl = URL.createObjectURL(blob);
      rootUrl = this.blobUrl;
    }

    const tiles = new TilesRenderer(rootUrl);
    this.tiles = tiles;

    if (config.kind === 'google-photorealistic' && config.googleApiKey) {
      tiles.registerPlugin(
        new GoogleCloudAuthPlugin({
          apiToken: config.googleApiKey,
          autoRefreshToken: true,
        })
      );
    }

    tiles.registerPlugin(
      new GLTFExtensionsPlugin({
        dracoLoader: this.dracoLoader,
        rtc: true,
        metadata: false,
        autoDispose: false,
      })
    );

    tiles.registerPlugin(
      new ReorientationPlugin({
        lat: MathUtils.degToRad(ORIGIN_COORDS.lat),
        lon: MathUtils.degToRad(ORIGIN_COORDS.lon),
        height: ORIGIN_COORDS.altitude,
      })
    );

    tiles.errorTarget = this.errorTarget;
    tiles.errorFalloff = 1;
    tiles.loadSiblings = true;
    tiles.maxTilesProcessed = 350;
    tiles.downloadQueue.maxJobsPerOrigin = 12;
    tiles.parseQueue.maxJobs = 4;
    tiles.lruCache.maxSize = 1400;
    tiles.lruCache.minSize = 1000;

    tiles.setCamera(this.camera);
    tiles.setResolutionFromRenderer(this.camera, this.renderer);

    tiles.addEventListener('load-root-tileset', () => {
      this.geo.syncFromTileset(tiles);
    });

    tiles.addEventListener('load-model', ({ scene: modelScene }) => {
      this.loadedModels++;
      this.clearWatchdog();

      if (config.styleMode === 'architectural') {
        modelScene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;

          mesh.material = this.materials.building;
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          if (mesh.geometry && !mesh.userData.hasArchitecturalEdges) {
            const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 26);
            const edges = new THREE.LineSegments(edgesGeo, this.materials.edge);
            edges.frustumCulled = false;
            edges.raycast = NOOP_RAYCAST;
            edges.userData.isEdgeHighlight = true;
            mesh.add(edges);
            mesh.userData.hasArchitecturalEdges = true;
          }
        });
      }
    });

    tiles.addEventListener('dispose-model', ({ scene: modelScene }) => {
      modelScene.traverse((obj) => {
        if (obj.userData.isEdgeHighlight && (obj as THREE.LineSegments).geometry) {
          (obj as THREE.LineSegments).geometry.dispose();
        }
      });
    });

    tiles.addEventListener('load-error', ({ error, url }) => {
      this.errorCount++;
      console.warn('[TilesRenderer] Tile load error:', url, error?.message ?? error);
      if (this.loadedModels === 0 && this.errorCount >= 3) {
        console.warn('[TilesetManager] Remote tileset unreachable/CORS-blocked; switching to OSM fallback.');
        this.activateOsmFallback();
      }
    });

    this.scene.add(tiles.group);

    // Watchdog: if remote tiles fail to yield any loaded geometry within 10s, engage OSM fallback
    this.watchdogTimer = window.setTimeout(() => {
      if (this.loadedModels === 0 && !this.fallbackActive) {
        console.warn('[TilesetManager] Timeout waiting for remote 3D Tiles; activating OSM fallback.');
        this.activateOsmFallback();
      }
    }, 10000);
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  dispose(): void {
    this.clearWatchdog();
    if (this.tiles) {
      this.scene.remove(this.tiles.group);
      this.tiles.dispose();
      this.tiles = null;
    }
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
    if (this.osmFallback) {
      this.scene.remove(this.osmFallback.group);
      this.osmFallback.dispose();
      this.osmFallback = null;
    }
    this.dracoLoader.dispose();
  }
}
