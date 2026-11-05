import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const FLAME_PATH = 'M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4';

// Ensure directories exist
const assetsDir = path.resolve('assets');
const iconsDir = path.resolve('public/icons');

fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });

// 1. icon-background.png (1024x1024 full gradient)
const bgSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="grad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#grad)"/>
</svg>`;

// 2. icon-foreground.png (1024x1024 transparent, flame inside central 60%)
// Central 60% = 614px. Scale 26 gives flame height ~525px, perfectly centered in safe area.
const fgSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <g transform="translate(512, 512) scale(26) translate(-12, -12.5)">
    <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

// 3. icon-only.png & icon.png (1024x1024 rounded square with gradient & cream flame)
const iconOnlySvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="grad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="16" stdDeviation="24" flood-color="#FF3D00" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect x="32" y="32" width="960" height="960" rx="216" fill="url(#grad)" filter="url(#shadow)"/>
  <g transform="translate(512, 512) scale(28) translate(-12, -12.5)">
    <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

// 4. splash.png & splash-dark.png (2732x2732, #090d16 background with flame icon at 25% width ~683px)
const splashWidth = 2732;
const badgeSize = Math.round(splashWidth * 0.25); // 683px
const badgeRadius = Math.round(badgeSize * 0.24); // ~164px
const badgeX = Math.round((splashWidth - badgeSize) / 2);
const badgeY = Math.round((splashWidth - badgeSize) / 2);
const flameScale = (badgeSize / 24) * 0.68; // ~19.35

const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <defs>
    <linearGradient id="splashGrad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
    <filter id="splashGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="20" stdDeviation="40" flood-color="#FF3D00" flood-opacity="0.4"/>
    </filter>
  </defs>
  <rect width="2732" height="2732" fill="#090d16"/>
  <g filter="url(#splashGlow)">
    <rect x="${badgeX}" y="${badgeY}" width="${badgeSize}" height="${badgeSize}" rx="${badgeRadius}" fill="url(#splashGrad)"/>
    <g transform="translate(1366, 1366) scale(${flameScale.toFixed(3)}) translate(-12, -12.5)">
      <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </g>
</svg>`;

// 5. PWA web manifest icons
const pwa192Svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <defs>
    <linearGradient id="pwaGrad192" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
  </defs>
  <rect width="192" height="192" rx="42" fill="url(#pwaGrad192)"/>
  <g transform="translate(96, 96) scale(5.2) translate(-12, -12.5)">
    <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

const pwa512Svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="pwaGrad512" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#pwaGrad512)"/>
  <g transform="translate(256, 256) scale(14) translate(-12, -12.5)">
    <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

// Maskable PWA icon (full bleed gradient with safe flame in central 70%)
const pwa512MaskableSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="pwaMaskGrad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FF3D00"/>
      <stop offset="100%" stop-color="#FF9100"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#pwaMaskGrad)"/>
  <g transform="translate(256, 256) scale(12.5) translate(-12, -12.5)">
    <path d="${FLAME_PATH}" fill="#FFD9B8" stroke="#FFD9B8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

async function main() {
  console.log('Generating Capacitor source assets in assets/...');
  
  await sharp(Buffer.from(bgSvg)).png().toFile(path.join(assetsDir, 'icon-background.png'));
  console.log('✓ assets/icon-background.png (1024x1024)');

  await sharp(Buffer.from(fgSvg)).png().toFile(path.join(assetsDir, 'icon-foreground.png'));
  console.log('✓ assets/icon-foreground.png (1024x1024)');

  await sharp(Buffer.from(iconOnlySvg)).png().toFile(path.join(assetsDir, 'icon-only.png'));
  console.log('✓ assets/icon-only.png (1024x1024)');

  await sharp(Buffer.from(iconOnlySvg)).png().toFile(path.join(assetsDir, 'icon.png'));
  console.log('✓ assets/icon.png (1024x1024)');

  await sharp(Buffer.from(splashSvg)).png().toFile(path.join(assetsDir, 'splash.png'));
  console.log('✓ assets/splash.png (2732x2732)');

  await sharp(Buffer.from(splashSvg)).png().toFile(path.join(assetsDir, 'splash-dark.png'));
  console.log('✓ assets/splash-dark.png (2732x2732)');

  console.log('\nGenerating PWA icons in public/icons/...');
  await sharp(Buffer.from(pwa192Svg)).png().toFile(path.join(iconsDir, 'icon-192.png'));
  console.log('✓ public/icons/icon-192.png');

  await sharp(Buffer.from(pwa512Svg)).png().toFile(path.join(iconsDir, 'icon-512.png'));
  console.log('✓ public/icons/icon-512.png');

  await sharp(Buffer.from(pwa512MaskableSvg)).png().toFile(path.join(iconsDir, 'icon-512-maskable.png'));
  console.log('✓ public/icons/icon-512-maskable.png');

  console.log('\nAll source assets generated successfully!');
}

main().catch(err => {
  console.error('Failed to generate assets:', err);
  process.exit(1);
});
