import { MathUtils, Matrix4, Vector3 } from 'three';
import { WGS84_ELLIPSOID, type Ellipsoid, type TilesRenderer } from '3d-tiles-renderer/three';
import type { Wgs84Point } from '../config/tilesetConfig';

/**
 * Converts between real-world WGS84 coordinates (lat/lon deg, altitude m)
 * and the local Three.js scene frame created by ReorientationPlugin.
 */
export class GeoCoordinateSystem {
  readonly origin: Wgs84Point;
  private ellipsoid: Ellipsoid;
  private ecefToLocal: Matrix4;
  private localToEcef: Matrix4;
  private readonly tmpVec = new Vector3();

  constructor(origin: Wgs84Point) {
    this.origin = { ...origin };
    this.ellipsoid = WGS84_ELLIPSOID.clone();
    this.localToEcef = new Matrix4();
    this.ecefToLocal = new Matrix4();

    this.ellipsoid.getObjectFrame(
      MathUtils.degToRad(origin.lat),
      MathUtils.degToRad(origin.lon),
      origin.altitude,
      0,
      0,
      0,
      this.localToEcef
    );
    this.ecefToLocal.copy(this.localToEcef).invert();
  }

  /**
   * Synchronize with an active TilesRenderer's ellipsoid and reoriented group matrix
   * once ReorientationPlugin has positioned `tiles.group`.
   */
  syncFromTileset(tiles: TilesRenderer): void {
    tiles.group.updateMatrixWorld(true);
    this.ellipsoid = tiles.ellipsoid;
    this.ecefToLocal.copy(tiles.group.matrixWorld);
    this.localToEcef.copy(this.ecefToLocal).invert();
  }

  /**
   * Convert WGS84 (lat deg, lon deg, ellipsoid altitude m) -> Three.js scene Vector3.
   */
  wgs84ToScene(point: Wgs84Point, target = new Vector3()): Vector3 {
    this.ellipsoid.getCartographicToPosition(
      MathUtils.degToRad(point.lat),
      MathUtils.degToRad(point.lon),
      point.altitude,
      target
    );
    return target.applyMatrix4(this.ecefToLocal);
  }

  /**
   * Convert Three.js scene Vector3 -> WGS84 (lat deg, lon deg, ellipsoid altitude m).
   */
  sceneToWgs84(scenePos: Vector3): Wgs84Point {
    this.tmpVec.copy(scenePos).applyMatrix4(this.localToEcef);
    const cart = { lat: 0, lon: 0, height: 0 };
    this.ellipsoid.getPositionToCartographic(this.tmpVec, cart);
    return {
      lat: MathUtils.radToDeg(cart.lat),
      lon: MathUtils.radToDeg(cart.lon),
      altitude: cart.height,
    };
  }
}
