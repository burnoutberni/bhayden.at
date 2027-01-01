import { createServer } from 'vite';

// Use the application's aliases and import.meta.glob to load the actual MD/MDX.
const vite = await createServer({
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});

export let notesData, content, media, i18nRouting;
try {
  [notesData, content, media, i18nRouting] = await Promise.all([
    vite.ssrLoadModule('/src/data/notes.ts'),
    vite.ssrLoadModule('/src/data/content.ts'),
    vite.ssrLoadModule('/src/data/noteMedia.ts'),
    vite.ssrLoadModule('/src/lib/i18nRouting.ts'),
  ]);
} finally {
  await vite.close();
}
