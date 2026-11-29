import { defineConfig, type PluginOption } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Modo "offline": un único HTML con todo incrustado para abrirlo con doble clic.
export default defineConfig(({ mode }) => {
  const offline = mode === 'offline';
  const plugins: PluginOption[] = offline ? [viteSingleFile({ removeViteModuleLoader: true })] : [];
  return {
    base: './',
    plugins,
    build: {
      outDir: offline ? 'dist-offline' : 'dist',
      target: 'es2022',
      assetsInlineLimit: offline ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 1500,
    },
    server: { host: true },
  };
});
