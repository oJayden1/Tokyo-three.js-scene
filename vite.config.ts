import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLEFILE === '1';

export default defineConfig({
  plugins: isSingleFile ? [viteSingleFile()] : [],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
});
