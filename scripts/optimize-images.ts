import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { Plugin } from 'vite';

const graphics = new Set(['taborstrasse/mobility-stat.png', 'taborstrasse/wien-plan-2035.png']);

export function optimizeImages(): Plugin {
  const assets = new Map<string, Buffer>();
  return {
    name: 'optimize-images',
    async config(_, { command }) {
      const images: Record<string, { src: string; width: number; height: number }> = {};
      if (command === 'build') {
        const root = path.resolve('public/static');
        for (const name of await readdir(root, { recursive: true })) {
          const file = name.split(path.sep).join('/');
          if (!/\.(png|jpe?g)$/i.test(file)) continue;
          // Root-level icons and archived hero originals are not inline content.
          if (!file.includes('/') && !file.startsWith('portrait')) continue;

          const input = path.join(root, name);
          const image = sharp(input);
          if (((await image.metadata()).pages ?? 1) > 1) continue;
          const lossless = graphics.has(file) || file.endsWith('.lossless.png');
          const { data, info } = await image.autoOrient()
            .webp(lossless ? { lossless: true } : { quality: 84 })
            .toBuffer({ resolveWithObject: true });
          const original = `/static/${file}`;
          const output = `optimized/${file}.webp`;
          const smaller = data.length < (await stat(input)).size;
          if (smaller) assets.set(output, data);
          images[original] = {
            src: smaller ? `/${output}` : original,
            width: info.width,
            height: info.height,
          };
        }
      }
      return { define: { __CONTENT_IMAGES__: JSON.stringify(images) } };
    },
    buildStart() {
      for (const [fileName, source] of assets) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
