# Project Guidelines

1. **Stack**: Use Vite, TypeScript, Three.js, and `3d-tiles-renderer` (`3d-tiles-renderer/three` and `3d-tiles-renderer/three/plugins`).
2. **Coordinate System**: Always position landmarks, cameras, and overlays using real WGS84 coordinates (latitude, longitude, altitude) converted through the tileset's ellipsoid/reorientation system—never hardcode arbitrary flat-grid coordinates.
3. **Modular Tile Sources**: Keep tile sources modular behind a single `src/config/tilesetConfig.ts` file so we can switch between untextured simulation tiles and Google Photorealistic 3D Tiles without rewriting camera or scene logic.
4. **API Keys & Secrets**: Never hardcode API keys in source files; always read them from `import.meta.env`.
