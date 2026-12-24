// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

import vue from '@astrojs/vue';
import tailwindcss from '@tailwindcss/vite';

const site = process.env.SITE_URL;

if (!site) {
  throw new Error(
    'SITE_URL is required. Set it in .env, in the production environment, and in build:fixture.',
  );
}

/**
 * The content build writes .astro/media-manifest.json with every public R2
 * path it used and .astro/publish-manifest.json with the content fingerprint
 * it built. Publish both next to the static site so operators can compare the
 * deployed media set and the Publisher Worker can confirm which content is live.
 */
function buildManifests() {
  const files = ['media-manifest.json', 'publish-manifest.json'];
  return {
    name: 'portfolio-build-manifests',
    hooks: {
      'astro:build:done': async (/** @type {{ dir: URL }} */ { dir }) => {
        const distDir = fileURLToPath(dir);
        const fixture = process.env.CONTENT_SOURCE === 'fixture';
        // Fixture builds must never inherit a manifest from a previous real build.
        if (fixture) {
          for (const file of files) fs.rmSync(path.join(distDir, file), { force: true });
          return;
        }
        for (const file of files) {
          const source = path.resolve('.astro', file);
          if (!fs.existsSync(source)) continue;
          fs.copyFileSync(source, path.join(distDir, file));
        }
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  integrations: [vue(), buildManifests()],
  site,
  // Cloudflare's htmlHandling enforces trailing slashes in production. Locally,
  // 'ignore' lets unknown extensionless URLs reach the custom 404 page instead
  // of Astro's built-in trailing-slash error response.
  trailingSlash: 'ignore',
  redirects: {
    '/projects': '/proyectos/',
    '/en/proyectos': '/en/projects/',
    '/en/resenas': '/en/reviews/',
    '/en/resenas/panel': '/en/reviews/panel/',
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
