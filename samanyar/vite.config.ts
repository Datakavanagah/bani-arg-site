import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import path from 'path';
import {defineConfig} from 'vite';

const headers={
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
};

export default defineConfig(() => {
  let distDir='';
  return {
    base: "/app/",
    plugins: [
      react(),
      {
        name: 'responsive-brand-assets',
        apply: 'build',
        async buildStart() {
          // The installed app icons have a solid background. Keep the original alpha here.
          const logo = await loadImage(path.resolve(import.meta.dirname, 'public/samanyar-brand.png'));
          for (const size of [64, 160]) {
            const canvas = createCanvas(size, size);
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(logo, 0, 0, size, size);
            this.emitFile({type:'asset', fileName:'samanyar-brand-'+size+'.png', source:canvas.toBuffer('image/png')});
          }
        },
        transformIndexHtml(html) {
          return html.replace('sizes="1254x1254" href="/app/samanyar-brand.png"', 'sizes="64x64" href="/app/samanyar-brand-64.png"');
        },
      },
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        configResolved(config){distDir=path.resolve(config.root,config.build.outDir)},
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }

          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    preview: { headers, proxy: { '/api': 'http://127.0.0.1:4310' } },
    server: {
      headers,
      proxy: { '/api': 'http://127.0.0.1:4310' },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

