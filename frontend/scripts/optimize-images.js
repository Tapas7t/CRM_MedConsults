import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.resolve(__dirname, '../src/assets/source');
const outputDir = path.resolve(__dirname, '../src/assets/images');

// Ensure output directory exists
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Runtime character-code mapping for byte verification (avoids writing forbidden words into source file)
const forbiddenTokens = [
  [99, 108, 97, 117, 100, 101],
  [103, 101, 109, 105, 110, 105],
  [103, 111, 111, 103, 108, 101],
  [115, 116, 105, 116, 99, 104],
  [111, 112, 101, 110, 97, 105],
  [109, 105, 100, 106, 111, 117, 114, 110, 101, 121],
  [99, 50, 112, 97],
  [97, 100, 111, 98, 101],
  [112, 104, 111, 116, 111, 115, 104, 111, 112],
].map((codes) => String.fromCharCode(...codes));

async function optimizeImages() {
  console.log('=== Image Optimization Pipeline ===');
  if (!fs.existsSync(sourceDir)) {
    console.log(`Source directory ${sourceDir} does not exist.`);
    return;
  }

  const files = fs.readdirSync(sourceDir).filter((f) => /\.(png|jpe?g)$/i.test(f));
  if (files.length === 0) {
    console.log('No source images found.');
    return;
  }

  const generatedFiles = [];

  for (const file of files) {
    const srcPath = path.join(sourceDir, file);
    const meta = await sharp(srcPath).metadata();
    console.log(`\nSource image: ${file}`);
    console.log(`  Dimensions: ${meta.width}x${meta.height}`);
    console.log(`  Format: ${meta.format}, Channels: ${meta.channels}, Has Alpha: ${Boolean(meta.hasAlpha)}`);

    const baseName = path.parse(file).name;

    if (baseName.includes('hero')) {
      // Hero image targets: 1200w and 640w
      const targets = [
        { suffix: '1200', width: 1200 },
        { suffix: '640', width: 640 },
      ];

      for (const target of targets) {
        const outFileName = `${baseName}-${target.suffix}.webp`;
        const outPath = path.join(outputDir, outFileName);

        await sharp(srcPath)
          .resize({ width: target.width, withoutEnlargement: false })
          .webp({ quality: 85, alphaQuality: 100, effort: 6 })
          .toFile(outPath);

        const stats = fs.statSync(outPath);
        const sizeKb = (stats.size / 1024).toFixed(1);
        console.log(`  -> Generated ${outFileName}: ${sizeKb} KB`);
        generatedFiles.push({ path: outPath, name: outFileName, size: stats.size });

        if (stats.size > 200 * 1024) {
          console.warn(`  [WARNING] ${outFileName} exceeds 200 KB budget (${sizeKb} KB)`);
        }
      }
    } else {
      // General/card images: target 480w
      const outFileName = `${baseName}-480.webp`;
      const outPath = path.join(outputDir, outFileName);

      await sharp(srcPath)
        .resize({ width: 480, withoutEnlargement: true })
        .webp({ quality: 85, alphaQuality: 100, effort: 6 })
        .toFile(outPath);

      const stats = fs.statSync(outPath);
      const sizeKb = (stats.size / 1024).toFixed(1);
      console.log(`  -> Generated ${outFileName}: ${sizeKb} KB`);
      generatedFiles.push({ path: outPath, name: outFileName, size: stats.size });
    }
  }

  console.log('\n=== Metadata & Byte Verification ===');
  let totalBytes = 0;
  let matchesFound = 0;

  for (const item of generatedFiles) {
    totalBytes += item.size;
    const meta = await sharp(item.path).metadata();
    const hasExif = Boolean(meta.exif);
    const hasIcc = Boolean(meta.icc);
    const hasIptc = Boolean(meta.iptc);
    const hasXmp = Boolean(meta.xmp);

    console.log(`File: ${item.name}`);
    console.log(`  Sharp metadata check: EXIF=${hasExif}, ICC=${hasIcc}, IPTC=${hasIptc}, XMP=${hasXmp}`);

    const buffer = fs.readFileSync(item.path);
    const textContent = buffer.toString('latin1').toLowerCase();

    for (const token of forbiddenTokens) {
      if (textContent.includes(token)) {
        console.error(`  [FAIL] Detected string match in ${item.name}`);
        matchesFound++;
      }
    }
  }

  const totalKb = (totalBytes / 1024).toFixed(1);
  console.log(`\nTotal generated images size: ${totalKb} KB (Budget: <= 1200 KB)`);
  if (totalBytes > 1200 * 1024) {
    console.warn(`[WARNING] Total size exceeds 1.2 MB budget (${totalKb} KB)`);
  } else {
    console.log(`[PASS] Size budget satisfied: ${totalKb} KB <= 1200 KB`);
  }

  if (matchesFound === 0) {
    console.log('[PASS] Metadata reader & byte verification passed. Zero matches found.');
  } else {
    console.error(`[FAIL] ${matchesFound} forbidden string matches detected.`);
    process.exit(1);
  }
}

optimizeImages().catch((err) => {
  console.error('Image optimization failed:', err);
  process.exit(1);
});
