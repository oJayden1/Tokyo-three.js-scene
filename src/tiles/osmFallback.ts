import * as THREE from 'three';
import { ORIGIN_COORDS, OVERPASS_ENDPOINT, type Wgs84Point } from '../config/tilesetConfig';
import type { GeoCoordinateSystem } from '../geo/geoCoord';
import type { ArchitecturalMaterials } from '../scene/environment';

interface OverpassNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
}

interface OverpassWay {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: Array<OverpassNode | OverpassWay | { type: string }>;
}

const DEFAULT_LEVEL_HEIGHT_M = 3.6;

function parseBuildingHeightMeters(tags: Record<string, string> | undefined, seed: number): number {
  if (tags) {
    const rawHeight = tags['height'] ?? tags['building:height'];
    if (rawHeight) {
      const parsed = parseFloat(rawHeight.replace(/[^\d.]/g, ''));
      if (Number.isFinite(parsed) && parsed >= 3 && parsed <= 700) {
        return parsed;
      }
    }
    const rawLevels = tags['building:levels'];
    if (rawLevels) {
      const levels = parseFloat(rawLevels);
      if (Number.isFinite(levels) && levels >= 1 && levels <= 150) {
        return levels * DEFAULT_LEVEL_HEIGHT_M;
      }
    }
  }
  // Deterministic height variation (10m to 44m) when OSM lacks height tags
  return 10 + ((seed * 2654435761) % 34);
}

/**
 * Procedural Tokyo Tower landmark positioned via WGS84 coordinates so fallback mode
 * preserves an unmistakable focal landmark at (35.6586, 139.7454).
 */
function buildProceduralTokyoTower(
  geo: GeoCoordinateSystem,
  materials: ArchitecturalMaterials
): THREE.Group {
  const group = new THREE.Group();
  const basePos = geo.wgs84ToScene({
    lat: 35.6586,
    lon: 139.7454,
    altitude: ORIGIN_COORDS.altitude + 14,
  });
  group.position.copy(basePos);

  const sections: Array<{ rBottom: number; rTop: number; h: number; y: number; radial: number }> = [
    { rBottom: 42, rTop: 20, h: 120, y: 0, radial: 4 },
    { rBottom: 20, rTop: 11, h: 90, y: 120, radial: 4 },
    { rBottom: 11, rTop: 4.5, h: 55, y: 210, radial: 4 },
    { rBottom: 3.0, rTop: 0.6, h: 68, y: 265, radial: 6 },
  ];

  for (const sec of sections) {
    const geom = new THREE.CylinderGeometry(sec.rTop, sec.rBottom, sec.h, sec.radial, 1, false);
    geom.rotateY(Math.PI / 4);
    const mesh = new THREE.Mesh(geom, materials.fallbackTower);
    mesh.position.y = sec.y + sec.h * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 10), materials.edge);
    mesh.add(edges);
    group.add(mesh);
  }

  // Main deck & top deck silhouettes
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 28), materials.fallbackTower);
  mainDeck.position.y = 150;
  mainDeck.castShadow = true;
  mainDeck.add(new THREE.LineSegments(new THREE.EdgesGeometry(mainDeck.geometry, 20), materials.edge));

  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 14), materials.fallbackTower);
  topDeck.position.y = 250;
  topDeck.castShadow = true;
  topDeck.add(new THREE.LineSegments(new THREE.EdgesGeometry(topDeck.geometry, 20), materials.edge));

  group.add(mainDeck, topDeck);
  return group;
}

/**
 * Last-resort synthetic city block layout converted strictly from WGS84 coordinates
 * if both PLATEAU 3D Tiles and Overpass API are offline.
 */
function buildSyntheticWgs84Blocks(
  center: Wgs84Point,
  geo: GeoCoordinateSystem,
  materials: ArchitecturalMaterials
): THREE.Group {
  const group = new THREE.Group();
  const baseAlt = ORIGIN_COORDS.altitude + 14;
  const gridRadius = 6;
  const dLat = 0.00085;
  const dLon = 0.00105;

  for (let i = -gridRadius; i <= gridRadius; i++) {
    for (let j = -gridRadius; j <= gridRadius; j++) {
      if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue; // Keep tower plaza open
      const seed = Math.abs(i * 73856093 ^ j * 19349663);
      const lat = center.lat + i * dLat;
      const lon = center.lon + j * dLon;
      const wLat = dLat * (0.48 + (seed % 25) * 0.01);
      const wLon = dLon * (0.48 + ((seed >> 3) % 25) * 0.01);
      const height = 16 + (seed % 7) * 14 + (Math.abs(i + j) < 3 ? 35 : 0);

      const corners = [
        geo.wgs84ToScene({ lat: lat - wLat * 0.5, lon: lon - wLon * 0.5, altitude: baseAlt }),
        geo.wgs84ToScene({ lat: lat - wLat * 0.5, lon: lon + wLon * 0.5, altitude: baseAlt }),
        geo.wgs84ToScene({ lat: lat + wLat * 0.5, lon: lon + wLon * 0.5, altitude: baseAlt }),
        geo.wgs84ToScene({ lat: lat + wLat * 0.5, lon: lon - wLon * 0.5, altitude: baseAlt }),
      ];

      const shape = new THREE.Shape();
      shape.moveTo(corners[0].x, -corners[0].z);
      for (let k = 1; k < corners.length; k++) {
        shape.lineTo(corners[k].x, -corners[k].z);
      }
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, corners[0].y, 0);

      const mesh = new THREE.Mesh(geom, materials.building);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), materials.edge));
      group.add(mesh);
    }
  }
  return group;
}

export class OsmFallbackLayer {
  readonly group = new THREE.Group();
  private readonly geo: GeoCoordinateSystem;
  private readonly materials: ArchitecturalMaterials;
  private readonly loadedRegions = new Set<string>();
  private towerAdded = false;

  constructor(geo: GeoCoordinateSystem, materials: ArchitecturalMaterials) {
    this.geo = geo;
    this.materials = materials;
  }

  async loadAround(center: Wgs84Point, radiusMeters = 850): Promise<number> {
    const regionKey = `${center.lat.toFixed(3)},${center.lon.toFixed(3)}`;
    if (this.loadedRegions.has(regionKey)) {
      return 0;
    }
    this.loadedRegions.add(regionKey);

    if (!this.towerAdded) {
      this.towerAdded = true;
      this.group.add(buildProceduralTokyoTower(this.geo, this.materials));
    }

    const query = `
      [out:json][timeout:12];
      (
        way["building"](around:${radiusMeters},${center.lat},${center.lon});
      );
      out body;
      >;
      out skel qt;
    `;

    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 11000);
      const res = await fetch(OVERPASS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Overpass HTTP ${res.status}`);
      }

      const data = (await res.json()) as OverpassResponse;
      const elements = data.elements ?? [];
      const nodes = new Map<number, OverpassNode>();
      const ways: OverpassWay[] = [];

      for (const el of elements) {
        if (el.type === 'node' && 'lat' in el && 'lon' in el) {
          nodes.set(el.id, el as OverpassNode);
        } else if (el.type === 'way' && 'nodes' in el) {
          ways.push(el as OverpassWay);
        }
      }

      const baseAlt = ORIGIN_COORDS.altitude + 14;
      const regionGroup = new THREE.Group();
      let builtCount = 0;

      for (const way of ways) {
        if (way.nodes.length < 4) continue;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < way.nodes.length - 1; i++) {
          const n = nodes.get(way.nodes[i]);
          if (n) {
            pts.push(this.geo.wgs84ToScene({ lat: n.lat, lon: n.lon, altitude: baseAlt }));
          }
        }
        if (pts.length < 3) continue;

        const shape = new THREE.Shape();
        shape.moveTo(pts[0].x, -pts[0].z);
        for (let i = 1; i < pts.length; i++) {
          shape.lineTo(pts[i].x, -pts[i].z);
        }
        shape.closePath();

        const height = parseBuildingHeightMeters(way.tags, way.id);
        const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
        geom.rotateX(-Math.PI / 2);
        geom.translate(0, pts[0].y, 0);

        const mesh = new THREE.Mesh(geom, this.materials.building);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 28), this.materials.edge);
        mesh.add(edges);

        regionGroup.add(mesh);
        builtCount++;
      }

      if (builtCount === 0) {
        this.group.add(buildSyntheticWgs84Blocks(center, this.geo, this.materials));
      } else {
        this.group.add(regionGroup);
      }

      return builtCount;
    } catch (err) {
      console.warn('[OSM Fallback] Overpass unreachable, using WGS84 procedural blocks:', err);
      this.group.add(buildSyntheticWgs84Blocks(center, this.geo, this.materials));
      return 0;
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    this.group.clear();
  }
}
