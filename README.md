# bhayden.at

Personal site built with React, TypeScript, and Vite.

The build includes static pre-rendering for main routes, producing HTML files per route in `dist/`.

## Run locally

```bash
pnpm install
pnpm run dev
```

## Tests and CI

Use Node 22 (latest patch) and the pnpm version pinned in `package.json`.
Install `ffmpeg` for waveform generation. Puppeteer installs Chrome by default;
set `PUPPETEER_EXECUTABLE_PATH` to use an existing Chrome executable.

```bash
pnpm check       # Full CI sequence, including the production build
pnpm lint        # ESLint for the app and tests
pnpm test        # Content, translations, media and isolated RSS fixtures
pnpm test:site   # Test an existing dist/ after pnpm build
```

The site suite serves `dist/` on a temporary loopback port. It checks every
configured route, note and 404 page with JavaScript disabled, compares the
published feed to the source notes, and exercises desktop and mobile flows
with JavaScript enabled. It fails on browser exceptions and verifies React
keeps the original heading node when hydrating each page.

## Build

```bash
pnpm run build
pnpm run preview
```

Vite builds the client in `dist/` and a build-only React entry in `build/ssr/`.
React’s static renderer waits for lazy routes and compiled MDX, then writes
complete HTML for `prerender.config.json`, all note URLs and `/404.html`.
Only `dist/` is deployed. Chrome is needed for the browser tests, not the build.

For note images, put JPEGs and PNGs in a subfolder of `public/static/` and use
the original `/static/...` URL in Markdown. Production builds serve smaller
WebP copies when available, including for the About portrait. Use `.lossless.png`
for new diagrams with text. Markdown images lazy-load by default; for a lead
image use `<NoteImage src="/static/..." alt="..." loading="eager" />`.

## Deploy

Deploy the contents of `dist/` to any static hosting provider (for example: Netlify, Vercel static output, Cloudflare Pages, or GitHub Pages).

GitHub Actions runs a frozen install and the full check sequence on pull requests
and pushes to `main`. Only successful pushes to `main` upload the tested `dist/`
to `DEPLOY_DIST_PATH` over SSH.

Required GitHub secrets for deploy:

- `SSH_HOST`
- `SSH_USER`
- `SSH_KEY`
- `SSH_PORT` (optional; defaults to `22`)
- `DEPLOY_DIST_PATH` (for example `/var/www/bhayden.at/dist`)

If you want newsletter signup and Plausible analytics to work in production, define the optional environment variables from `.env.example` in your deployment environment.

Manual flow:

1. Run `pnpm install --frozen-lockfile`.
2. Run `pnpm run build`.
3. Publish `dist/`.

## Caddy

Example `Caddyfile` for serving this site as static pre-rendered pages:

```caddy
bhayden.at, www.bhayden.at {
	encode zstd gzip

	root * /var/www/bhayden.at/dist
	file_server

	header {
		X-Content-Type-Options nosniff
		X-Frame-Options SAMEORIGIN
		Referrer-Policy strict-origin-when-cross-origin
	}
}
```

After each deploy, copy your new `dist/` build to `/var/www/bhayden.at/dist` and reload Caddy.
