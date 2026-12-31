import { StrictMode } from 'react';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import App from './App';
import { notes } from './data/notes';

export const noteRoutes = notes.map(({ slug }) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid note slug: ${slug}`);
  return `/notes/${slug}`;
});

export async function render(route: string) {
  const errors: unknown[] = [];
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter location={route}>
        <App />
      </StaticRouter>
    </StrictMode>,
    {
      // Keep even large Suspense boundaries inline, visible without streaming scripts.
      progressiveChunkSize: Infinity,
      onError(error) { errors.push(error); },
    },
  );
  if (errors.length) throw new AggregateError(errors, `Failed to render ${route}`);
  return new Response(prelude).text();
}
