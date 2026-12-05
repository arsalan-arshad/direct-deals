#!/usr/bin/env node
/**
 * Rasterize brand SVGs into favicon / app icons / OG + Twitter cards.
 * Sources live in assets/; deployable copies go to public/ and app/.
 *
 * Run: pnpm assets:generate
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const require = createRequire(path.join(root, 'package.json'));

const sharp = require(
  require.resolve('sharp', { paths: [path.dirname(require.resolve('next/package.json'))] }),
);
const toIco = require('to-ico');

const assets = path.join(root, 'assets');
const pub = path.join(root, 'public');
const appDir = path.join(root, 'app');

async function ensureDirs() {
  await mkdir(path.join(pub, 'brand'), { recursive: true });
  await mkdir(path.join(pub, 'icons'), { recursive: true });
}

async function svgBuffer(name) {
  return readFile(path.join(assets, name));
}

async function pngFromSvg(svg, width, height, outPath, opts = {}) {
  const pipeline = sharp(svg, { density: opts.density ?? 384 }).resize(width, height, {
    fit: 'contain',
    background: opts.background ?? { r: 0, g: 0, b: 0, alpha: 0 },
  });
  if (opts.flatten) {
    pipeline.flatten({ background: opts.flatten });
  }
  await pipeline.png().toFile(outPath);
  console.log('wrote', path.relative(root, outPath));
}

async function main() {
  await ensureDirs();

  const mark = await svgBuffer('logo-mark.svg');
  const logo = await svgBuffer('logo.svg');
  const banner = await svgBuffer('banner.svg');
  const og = await svgBuffer('og-template.svg');

  await copyFile(path.join(assets, 'logo-mark.svg'), path.join(pub, 'brand', 'logo-mark.svg'));
  await copyFile(path.join(assets, 'logo.svg'), path.join(pub, 'brand', 'logo.svg'));
  await copyFile(path.join(assets, 'banner.svg'), path.join(pub, 'brand', 'banner.svg'));
  await copyFile(path.join(assets, 'logo-mark.svg'), path.join(appDir, 'icon.svg'));
  await copyFile(path.join(assets, 'logo-mark.svg'), path.join(pub, 'icon.svg'));
  console.log('wrote public/brand/*.svg + icon.svg');

  await pngFromSvg(mark, 180, 180, path.join(appDir, 'apple-icon.png'), {
    flatten: { r: 31, g: 42, b: 68 },
  });
  await copyFile(path.join(appDir, 'apple-icon.png'), path.join(pub, 'apple-icon.png'));
  await pngFromSvg(mark, 192, 192, path.join(pub, 'icons', 'icon-192.png'), {
    flatten: { r: 31, g: 42, b: 68 },
  });
  await pngFromSvg(mark, 512, 512, path.join(pub, 'icons', 'icon-512.png'), {
    flatten: { r: 31, g: 42, b: 68 },
  });
  await pngFromSvg(mark, 32, 32, path.join(pub, 'icons', 'icon-32.png'), {
    flatten: { r: 31, g: 42, b: 68 },
  });

  const icoPngs = await Promise.all(
    [16, 32, 48].map((size) =>
      sharp(mark, { density: 384 })
        .resize(size, size, { fit: 'contain', background: { r: 31, g: 42, b: 68, alpha: 1 } })
        .flatten({ background: { r: 31, g: 42, b: 68 } })
        .png()
        .toBuffer(),
    ),
  );
  const ico = await toIco(icoPngs);
  await writeFile(path.join(appDir, 'favicon.ico'), ico);
  await writeFile(path.join(pub, 'favicon.ico'), ico);
  console.log('wrote favicon.ico');

  await pngFromSvg(logo, 640, 128, path.join(pub, 'brand', 'logo.png'), {
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  await pngFromSvg(banner, 1600, 480, path.join(pub, 'brand', 'banner.png'), {
    flatten: { r: 246, g: 244, b: 239 },
  });
  await sharp(banner, { density: 192 })
    .resize(1600, 480, { fit: 'contain', background: { r: 246, g: 244, b: 239, alpha: 1 } })
    .flatten({ background: { r: 246, g: 244, b: 239 } })
    .webp({ quality: 90 })
    .toFile(path.join(pub, 'brand', 'banner.webp'));
  console.log('wrote public/brand/banner.webp');

  await pngFromSvg(og, 1200, 630, path.join(pub, 'og.png'), {
    flatten: { r: 31, g: 42, b: 68 },
    density: 192,
  });
  await copyFile(path.join(pub, 'og.png'), path.join(pub, 'twitter-image.png'));
  await copyFile(path.join(pub, 'og.png'), path.join(appDir, 'opengraph-image.png'));
  await copyFile(path.join(pub, 'og.png'), path.join(appDir, 'twitter-image.png'));
  console.log('wrote og + twitter images');
  console.log('done');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
