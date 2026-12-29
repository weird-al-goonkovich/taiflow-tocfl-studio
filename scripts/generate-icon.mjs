import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const buildDir = path.join(root, 'build');
const publicDir = path.join(root, 'public');
const iconsetDir = path.join(buildDir, 'icon.iconset');
const svgSource = path.join(publicDir, 'favicon.svg');
const qlOut = path.join(buildDir, 'favicon.svg.png');
const png1024 = path.join(buildDir, 'icon-1024.png');
const icnsOut = path.join(buildDir, 'icon.icns');

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });
fs.rmSync(iconsetDir, { recursive: true, force: true });
fs.mkdirSync(iconsetDir, { recursive: true });

// Render high-res 1024x1024 PNG from our crisp vector SVG using macOS QuickLook
execFileSync('qlmanage', ['-t', '-s', '1024', '-o', buildDir, svgSource], { stdio: 'ignore' });
if (!fs.existsSync(qlOut)) {
  throw new Error('qlmanage did not produce favicon.svg.png');
}
execFileSync('sips', ['-z', '1024', '1024', qlOut, '--out', png1024], { stdio: 'ignore' });
fs.rmSync(qlOut, { force: true });

// Generate PWA icons in public/
execFileSync('sips', ['-z', '192', '192', png1024, '--out', path.join(publicDir, 'pwa-192x192.png')], { stdio: 'ignore' });
execFileSync('sips', ['-z', '512', '512', png1024, '--out', path.join(publicDir, 'pwa-512x512.png')], { stdio: 'ignore' });

// Generate macOS .iconset sizes
const sizes = [
  ['icon_16x16.png', 16],
  ['icon_16x16@2x.png', 32],
  ['icon_32x32.png', 32],
  ['icon_32x32@2x.png', 64],
  ['icon_128x128.png', 128],
  ['icon_128x128@2x.png', 256],
  ['icon_256x256.png', 256],
  ['icon_256x256@2x.png', 512],
  ['icon_512x512.png', 512],
  ['icon_512x512@2x.png', 1024],
];

for (const [name, px] of sizes) {
  execFileSync('sips', ['-z', String(px), String(px), png1024, '--out', path.join(iconsetDir, name)], {
    stdio: 'ignore',
  });
}

execFileSync('iconutil', ['-c', 'icns', iconsetDir, '-o', icnsOut], { stdio: 'inherit' });
console.log(`Generated ${icnsOut} and PWA icons successfully.`);
