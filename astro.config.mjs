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
 * path it used. Publish it next to the static site so operators can compare
 * the deployed media set with the current Firestore graph before deleting.
 */
function mediaManifest() {
  return {
    name: 'portfolio-media-manifest',
    hooks: {
      'astro:build:done': async (/** @type {{ dir: URL }} */ { dir }) => {
        const target = path.join(fileURLToPath(dir), 'media-manifest.json');
        // Fixture builds must never inherit a manifest from a previous real build.
        if (process.env.CONTENT_SOURCE === 'fixture') {
          fs.rmSync(target, { force: true });
          return;
        }
        const source = path.resolve('.astro/media-manifest.json');
        if (!fs.existsSync(source)) return;
        fs.copyFileSync(source, target);
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  integrations: [vue(), mediaManifest()],
  site,
  trailingSlash: 'always',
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
