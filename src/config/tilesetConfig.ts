export interface Wgs84Point {
  lat: number;
  lon: number;
  altitude: number;
}

export interface CameraPreset {
  id: string;
  label: string;
  shortLabel: string;
  target: Wgs84Point;
  camera: Wgs84Point;
}

export interface PlateauWardEntry {
  code: string;
  name: string;
  url: string;
  geometricError: number;
  /** [westRad, southRad, eastRad, northRad, minHeightM, maxHeightM] */
  region: [number, number, number, number, number, number];
}

export type TilesetSourceKind = 'plateau' | 'google-photorealistic';

export interface TilesetSourceConfig {
  kind: TilesetSourceKind;
  label: string;
  styleMode: 'architectural' | 'photorealistic';
  googleApiKey?: string;
  googleRootUrl?: string;
  plateauWards?: PlateauWardEntry[];
}

/**
 * Local tangent-plane reorientation origin centered on Tokyo Tower.
 * Altitude 35.0m WGS84 ellipsoid height corresponds roughly to Tokyo Bay datum
 * (~36.7m geoid undulation minus minor local margin so low-lying wards sit >= Y=0).
 */
export const ORIGIN_COORDS: Wgs84Point = {
  lat: 35.6586,
  lon: 139.7454,
  altitude: 35.0,
};

/**
 * Landmark camera presets expressed strictly in WGS84 coordinates (deg, deg, m ellipsoid height).
 * Initial view centers on Tokyo Tower looking WNW toward Shibuya and Shinjuku.
 */
export const LANDMARKS: readonly CameraPreset[] = [
  {
    id: 'tokyo-tower',
    label: 'Tokyo Tower',
    shortLabel: 'Tokyo Tower',
    target: { lat: 35.6586, lon: 139.7454, altitude: 175 },
    camera: { lat: 35.6534, lon: 139.7548, altitude: 420 },
  },
  {
    id: 'shibuya',
    label: 'Shibuya Crossing',
    shortLabel: 'Shibuya Crossing',
    target: { lat: 35.6595, lon: 139.7004, altitude: 70 },
    camera: { lat: 35.6556, lon: 139.7066, altitude: 265 },
  },
  {
    id: 'shinjuku',
    label: 'Shinjuku',
    shortLabel: 'Shinjuku',
    target: { lat: 35.6896, lon: 139.6917, altitude: 155 },
    camera: { lat: 35.6844, lon: 139.6996, altitude: 430 },
  },
  {
    id: 'skytree',
    label: 'Tokyo Skytree',
    shortLabel: 'Skytree',
    target: { lat: 35.7101, lon: 139.8107, altitude: 290 },
    camera: { lat: 35.7040, lon: 139.8012, altitude: 530 },
  },
] as const;

/**
 * Official Japan MLIT Project PLATEAU 2025 untextured LOD1/LOD2 3D Tiles for all 23 Tokyo wards.
 * Source: https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets
 */
export const TOKYO_23_WARDS: PlateauWardEntry[] = [
  {
    code: '13101',
    name: '千代田区',
    url: 'https://assets.cms.plateau.reearth.io/assets/72/e900e5-938c-4376-a9de-a124b270880c/13101_chiyoda-ku_pref_2025_citygml_1_op_bldg_3dtiles_13101_chiyoda-ku_lod2_no_texture/tileset.json',
    geometricError: 415.66,
    region: [2.4387514681, 0.6225417171, 2.4396695202, 0.6231729322, 35.34, 252.18],
  },
  {
    code: '13102',
    name: '中央区',
    url: 'https://assets.cms.plateau.reearth.io/assets/92/43303e-6eb5-44ad-b65f-e21e63bdf98a/13102_chuo-ku_pref_2025_citygml_1_op_bldg_3dtiles_13102_chuo-ku_lod2_no_texture/tileset.json',
    geometricError: 285.49,
    region: [2.4392518984, 0.6221448327, 2.4398302756, 0.6230204015, 24.91, 278.19],
  },
  {
    code: '13103',
    name: '港区',
    url: 'https://assets.cms.plateau.reearth.io/assets/c7/1aabcb-eb54-4cfe-9b75-3a6458c9d29e/13103_minato-ku_pref_2025_citygml_1_op_bldg_3dtiles_13103_minato-ku_lod2_no_texture/tileset.json',
    geometricError: 453.68,
    region: [2.4383794156, 0.6216659178, 2.4396638419, 0.6227766823, 37.69, 387.11],
  },
  {
    code: '13104',
    name: '新宿区',
    url: 'https://assets.cms.plateau.reearth.io/assets/2f/d4f9a7-13ad-43cb-b984-033803199eab/13104_shinjuku-ku_pref_2025_citygml_1_op_bldg_3dtiles_13104_shinjuku-ku_lod2_no_texture/tileset.json',
    geometricError: 344.8,
    region: [2.437758833, 0.6226205702, 2.4390006372, 0.6236013588, 53.0, 332.29],
  },
  {
    code: '13105',
    name: '文京区',
    url: 'https://assets.cms.plateau.reearth.io/assets/ed/58552b-52fc-484b-99c0-b1313e2d717d/13105_bunkyo-ku_pref_2025_citygml_1_op_bldg_3dtiles_13105_bunkyo-ku_lod2_no_texture/tileset.json',
    geometricError: 270.28,
    region: [2.4385269148, 0.623075075, 2.4394892458, 0.6237087713, 38.08, 190.84],
  },
  {
    code: '13106',
    name: '台東区',
    url: 'https://assets.cms.plateau.reearth.io/assets/89/471b74-c5ca-4673-afaa-c194d18b5c8c/13106_taito-ku_city_2025_citygml_1_op_bldg_3dtiles_lod2_no_texture/tileset.json',
    geometricError: 450,
    region: [2.4393142758, 0.6229996033, 2.4401240629, 0.6236339461, 34.99, 178.91],
  },
  {
    code: '13107',
    name: '墨田区',
    url: 'https://assets.cms.plateau.reearth.io/assets/8a/cb11d1-af42-4a84-a63c-6c6461896e2b/13107_sumida-ku_pref_2025_citygml_1_op_bldg_3dtiles_13107_sumida-ku_lod2_no_texture/tileset.json',
    geometricError: 634.88,
    region: [2.439790911, 0.622851709, 2.440661571, 0.6238232922, 33.17, 671.87],
  },
  {
    code: '13108',
    name: '江東区',
    url: 'https://assets.cms.plateau.reearth.io/assets/69/e06917-ca70-4b93-810b-765fb29ce233/13108_koto-ku_pref_2025_citygml_1_op_bldg_3dtiles_13108_koto-ku_lod2_no_texture/tileset.json',
    geometricError: 455.07,
    region: [2.4394497245, 0.6209653795, 2.4408302186, 0.6232146754, 35.79, 222.79],
  },
  {
    code: '13109',
    name: '品川区',
    url: 'https://assets.cms.plateau.reearth.io/assets/be/403449-37a8-4dbb-a756-c3d4e6639f5d/13109_shinagawa-ku_pref_2025_citygml_1_op_bldg_3dtiles_13109_shinagawa-ku_lod2_no_texture/tileset.json',
    geometricError: 431.03,
    region: [2.4381418922, 0.6210766102, 2.4395086535, 0.6220624255, 37.72, 210.12],
  },
  {
    code: '13110',
    name: '目黒区',
    url: 'https://assets.cms.plateau.reearth.io/assets/84/6f6772-5536-45b6-a7bd-fae36735a79a/13110_meguro-ku_pref_2025_citygml_1_op_bldg_3dtiles_13110_meguro-ku_lod2_no_texture/tileset.json',
    geometricError: 234.24,
    region: [2.4375562416, 0.6213482216, 2.4385343053, 0.6224553535, 39.34, 208.66],
  },
  {
    code: '13111',
    name: '大田区',
    url: 'https://assets.cms.plateau.reearth.io/assets/1b/e7ae85-9dbb-4b17-af10-86da7641d370/13111_ota-ku_pref_2025_citygml_1_op_bldg_3dtiles_13111_ota-ku_lod2_no_texture/tileset.json',
    geometricError: 1002.53,
    region: [2.4374025586, 0.6200005791, 2.4404139337, 0.6215658065, 36.54, 156.01],
  },
  {
    code: '13112',
    name: '世田谷区',
    url: 'https://assets.cms.plateau.reearth.io/assets/1a/57c9bb-cbed-47c0-be15-bbe662eabce4/13112_setagaya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13112_setagaya-ku_lod2_no_texture/tileset.json',
    geometricError: 361.15,
    region: [2.4361745751, 0.6211954405, 2.4379892262, 0.6227830869, 42.66, 201.41],
  },
  {
    code: '13113',
    name: '渋谷区',
    url: 'https://assets.cms.plateau.reearth.io/assets/4c/92c509-8082-47cb-9c0c-cab712d49dbd/13113_shibuya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13113_shibuya-ku_lod2_no_texture/tileset.json',
    geometricError: 316.06,
    region: [2.4375512849, 0.6220571496, 2.4386398363, 0.6229448725, 48.98, 316.83],
  },
  {
    code: '13114',
    name: '中野区',
    url: 'https://assets.cms.plateau.reearth.io/assets/b7/d791c7-3f75-4050-b8bd-73bdc13b7b06/13114_nakano-ku_pref_2025_citygml_1_op_bldg_3dtiles_13114_nakano-ku_lod2_no_texture/tileset.json',
    geometricError: 165.01,
    region: [2.4369033609, 0.622674271, 2.4381221346, 0.6237025342, 57.3, 217.84],
  },
  {
    code: '13115',
    name: '杉並区',
    url: 'https://assets.cms.plateau.reearth.io/assets/e2/1fef96-52b5-4de3-9431-51e020f5c02c/13115_suginami-ku_city_2025_citygml_1_op_bldg_3dtiles_13115_suginami-ku_lod2_no_texture/tileset.json',
    geometricError: 241.71,
    region: [2.4362206636, 0.6224877028, 2.4376582142, 0.623613931, 69.79, 172.55],
  },
  {
    code: '13116',
    name: '豊島区',
    url: 'https://assets.cms.plateau.reearth.io/assets/00/c773a5-1b08-48bc-9f65-958952afd4db/13116_toshima-ku_pref_2025_citygml_1_op_bldg_3dtiles_13116_toshima-ku_lod2_no_texture/tileset.json',
    geometricError: 466.4,
    region: [2.4378352829, 0.6232995306, 2.4391435283, 0.623884232, 49.32, 323.76],
  },
  {
    code: '13117',
    name: '北区',
    url: 'https://assets.cms.plateau.reearth.io/assets/31/7809c7-4856-4b02-9667-43769ada845b/13117_kita-ku_pref_2025_citygml_1_op_bldg_3dtiles_13117_kita-ku_lod2_no_texture/tileset.json',
    geometricError: 290.81,
    region: [2.4380412642, 0.6236365703, 2.439458284, 0.6247486385, 37.66, 158.61],
  },
  {
    code: '13118',
    name: '荒川区',
    url: 'https://assets.cms.plateau.reearth.io/assets/14/3bfbb7-a021-4fc4-95e7-7a4f6d8c4e2a/13118_arakawa-ku_pref_2025_citygml_1_op_bldg_3dtiles_13118_arakawa-ku_lod2_no_texture/tileset.json',
    geometricError: 318.37,
    region: [2.4390891107, 0.6235154634, 2.4402049895, 0.6240285604, 36.69, 195.25],
  },
  {
    code: '13119',
    name: '板橋区',
    url: 'https://assets.cms.plateau.reearth.io/assets/fa/9dd850-4b6b-4c55-b32e-081a5f23c8da/13119_itabashi-ku_pref_2025_citygml_1_op_bldg_3dtiles_13119_itabashi-ku_lod2_no_texture/tileset.json',
    geometricError: 249.68,
    region: [2.4369077639, 0.6237080995, 2.4386220154, 0.6248194438, 38.48, 170.95],
  },
  {
    code: '13120',
    name: '練馬区',
    url: 'https://assets.cms.plateau.reearth.io/assets/e2/1a7f05-4810-4330-a66d-24956da0040b/13120_nerima-ku_pref_2025_citygml_1_op_bldg_3dtiles_13120_nerima-ku_lod2_no_texture/tileset.json',
    geometricError: 255.45,
    region: [2.435834424, 0.6232891646, 2.4378953564, 0.6244784077, 70.26, 193.47],
  },
  {
    code: '13121',
    name: '足立区',
    url: 'https://assets.cms.plateau.reearth.io/assets/60/d9f227-68b4-41a4-a893-8b56bb826f3b/13121_adachi-ku_pref_2025_citygml_1_op_bldg_3dtiles_13121_adachi-ku_lod2_no_texture/tileset.json',
    geometricError: 331.33,
    region: [2.4388651159, 0.6237673394, 2.4409783106, 0.6251332311, 36.23, 147.93],
  },
  {
    code: '13122',
    name: '葛飾区',
    url: 'https://assets.cms.plateau.reearth.io/assets/61/269e0d-405d-47e6-a28d-b955dfef8d34/13122_katsushika-ku_pref_2025_citygml_1_op_bldg_3dtiles_13122_katsushika-ku_lod2_no_texture/tileset.json',
    geometricError: 304.79,
    region: [2.440203966, 0.623296218, 2.4415506525, 0.6247691423, 32.53, 177.42],
  },
  {
    code: '13123',
    name: '江戸川区',
    url: 'https://assets.cms.plateau.reearth.io/assets/ca/d926ee-b9fd-44af-9643-e5f49bdf584a/13123_edogawa-ku_pref_2025_citygml_1_op_bldg_3dtiles_13123_edogawa-ku_lod2_no_texture/tileset.json',
    geometricError: 389.56,
    region: [2.4405587934, 0.6219993705, 2.4420218674, 0.62396462, 35.02, 150.99],
  },
];

export const OVERPASS_ENDPOINT =
  (import.meta.env.VITE_OVERPASS_ENDPOINT as string | undefined) ||
  'https://overpass-api.de/api/interpreter';

/**
 * Builds a single virtual 3D Tiles root tileset combining all 23 Tokyo wards
 * so TilesRenderer streams only the wards near/within the camera frustum.
 */
export function buildPlateauCompositeTileset(wards: PlateauWardEntry[] = TOKYO_23_WARDS) {
  const west = Math.min(...wards.map((w) => w.region[0]));
  const south = Math.min(...wards.map((w) => w.region[1]));
  const east = Math.max(...wards.map((w) => w.region[2]));
  const north = Math.max(...wards.map((w) => w.region[3]));
  const minH = Math.min(...wards.map((w) => w.region[4]));
  const maxH = Math.max(...wards.map((w) => w.region[5]));

  return {
    asset: { version: '1.0' },
    geometricError: 8000,
    root: {
      boundingVolume: {
        region: [west, south, east, north, minH, maxH],
      },
      geometricError: 4000,
      refine: 'ADD',
      children: wards.map((ward) => ({
        boundingVolume: { region: ward.region },
        // Keep ward tilesets discoverable from across central Tokyo (~15 km)
        geometricError: Math.max(ward.geometricError * 2.5, 900),
        refine: 'ADD',
        content: {
          uri: ward.url,
        },
      })),
    },
  };
}

/**
 * Resolves the active tile source from environment variables without touching scene or camera code.
 * Supported: 'plateau' (default) or 'google-photorealistic' (requires VITE_GOOGLE_MAPS_API_KEY).
 */
export function getActiveTilesetSource(
  overrideKind?: TilesetSourceKind
): TilesetSourceConfig {
  const envKind = import.meta.env.VITE_TILESET_SOURCE as TilesetSourceKind | undefined;
  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const requestedKind = overrideKind ?? envKind ?? 'plateau';

  if (requestedKind === 'google-photorealistic' && googleApiKey) {
    return {
      kind: 'google-photorealistic',
      label: 'Google Photorealistic 3D Tiles',
      styleMode: 'photorealistic',
      googleApiKey,
      googleRootUrl: 'https://tile.googleapis.com/v1/3dtiles/root.json',
    };
  }

  return {
    kind: 'plateau',
    label: 'MLIT Project PLATEAU · Tokyo 23 Wards (LOD1/LOD2)',
    styleMode: 'architectural',
    plateauWards: TOKYO_23_WARDS,
  };
}
