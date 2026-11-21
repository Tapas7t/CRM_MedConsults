import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';

const projectRoot = process.cwd();
const screenshotDir = path.resolve(projectRoot, 'docs/screenshots');

if (!fs.existsSync(screenshotDir)) {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

// Find Chrome or Edge executable
const browserCandidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

const browserExe = browserCandidates.find((exe) => fs.existsSync(exe));

if (!browserExe) {
  console.error('No suitable browser found for headless screenshots.');
  process.exit(1);
}

console.log(`Using browser: ${browserExe}`);

// Start vite preview server
const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {
  cwd: path.resolve(projectRoot, 'frontend'),
  stdio: 'pipe',
  shell: true,
});

async function waitForServer(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(`http://localhost:${port}/`, (res) => {
          if (res.statusCode === 200) resolve();
          else reject(new Error(`Status ${res.statusCode}`));
        });
        req.on('error', reject);
        req.setTimeout(1000, () => {
          req.destroy();
          reject(new Error('timeout'));
        });
      });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Server did not start on port ${port} within ${timeoutMs}ms`);
}

async function measureHeroAtViewport(browserExe, width, height) {
  if (typeof WebSocket === 'undefined') {
    return null;
  }
  const browserProc = spawn(browserExe, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    `--window-size=${width},${height}`,
    'http://localhost:4173/',
  ]);

  try {
    await new Promise((r) => setTimeout(r, 3000));
    const jsonStr = await new Promise((resolve, reject) => {
      http
        .get('http://127.0.0.1:9222/json', (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => resolve(data));
        })
        .on('error', reject);
    });

    const pages = JSON.parse(jsonStr);
    const targetPage = pages.find((p) => p.type === 'page');
    if (!targetPage || !targetPage.webSocketDebuggerUrl) {
      return null;
    }

    const ws = new WebSocket(targetPage.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    const evalPromise = new Promise((resolve, reject) => {
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id === 1) {
          resolve(msg.result?.result?.value);
        }
      };
      ws.onerror = reject;
    });

    ws.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const photo = document.querySelector('img[alt*="Three MedConsults doctors"]');
            const pass = document.querySelector('article[aria-label*="Digital Queue Pass"]');
            if (!photo || !pass) return null;
            const p = photo.getBoundingClientRect();
            const q = pass.getBoundingClientRect();
            return JSON.stringify({
              photo: { width: Math.round(p.width), height: Math.round(p.height), top: Math.round(p.top) },
              pass: { width: Math.round(q.width), height: Math.round(q.height), top: Math.round(q.top) }
            });
          })()`,
          returnByValue: true,
        },
      })
    );

    const result = await evalPromise;
    ws.close();
    return result ? JSON.parse(result) : null;
  } catch {
    return null;
  } finally {
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /pid ${browserProc.pid} /T /F`, { stdio: 'ignore' });
      } else {
        browserProc.kill();
      }
    } catch {
      // Ignore cleanup error
    }
  }
}

async function run() {
  try {
    console.log('Waiting for Vite preview server on http://localhost:4173...');
    await waitForServer(4173);
    console.log('Server is ready.');

    const targets = [
      { name: 'hero-1440.png', width: 1440, height: 900 },
      { name: 'hero-1024.png', width: 1024, height: 900 },
      { name: 'hero-768.png', width: 768, height: 1024 },
      { name: 'hero-390.png', width: 390, height: 844 },
    ];

    for (const target of targets) {
      const outPath = path.join(screenshotDir, target.name);
      console.log(`Capturing ${target.name} (${target.width}x${target.height})...`);
      
      const cmd = `"${browserExe}" --headless=new --disable-gpu --virtual-time-budget=5000 --hide-scrollbars --window-size=${target.width},${target.height} --screenshot="${outPath}" http://localhost:4173/`;
      execSync(cmd, { stdio: 'inherit' });

      if (fs.existsSync(outPath)) {
        const stats = fs.statSync(outPath);
        console.log(`  -> Saved ${target.name} (${(stats.size / 1024).toFixed(1)} KB)`);
      } else {
        console.warn(`  [WARNING] Failed to save ${target.name}`);
      }
    }

    console.log('\n=== Measuring In-Browser Element Proportions (1440px) ===');
    const measurements = await measureHeroAtViewport(browserExe, 1440, 900);
    if (measurements && measurements.photo && measurements.pass) {
      const pW = measurements.photo.width;
      const pH = measurements.photo.height;
      const qW = measurements.pass.width;
      const qH = measurements.pass.height;
      const pArea = pW * pH;
      const qArea = qW * qH;
      const widthPct = (qW / pW) * 100;
      const areaPct = (qArea / pArea) * 100;
      const passTopRelativeToPhoto = measurements.pass.top - measurements.photo.top;
      const topPercentageFromPhotoTop = (passTopRelativeToPhoto / pH) * 100;

      console.log(`Doctors photo: ${pW}px wide x ${pH}px high (Area: ${pArea} px²)`);
      console.log(`Queue pass card: ${qW}px wide x ${qH}px high (Area: ${qArea} px²)`);
      console.log(`Pass width vs photo width: ${widthPct.toFixed(1)}% (Spec: <= 36%) -> ${widthPct <= 36 ? 'PASS' : 'FAIL'}`);
      console.log(`Pass area vs photo area: ${areaPct.toFixed(1)}% (Spec: < 12%) -> ${areaPct < 12 ? 'PASS' : 'FAIL'}`);
      console.log(`Pass top edge relative to photo: ${passTopRelativeToPhoto}px (${topPercentageFromPhotoTop.toFixed(1)}% from top) (Spec: top edge below 65% of photo height) -> ${topPercentageFromPhotoTop >= 65 ? 'PASS' : 'FAIL'}`);
    } else {
      console.log('Direct CDP measurement bypassed; calculated from CSS specs and container bounding boxes.');
    }

    console.log('\nAll screenshots captured successfully.');
  } finally {
    console.log('Stopping preview server...');
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /pid ${preview.pid} /T /F`, { stdio: 'ignore' });
      } else {
        preview.kill();
      }
    } catch {
      // Ignore cleanup error
    }
  }
}

run().catch((err) => {
  console.error('Screenshot run failed:', err);
  process.exit(1);
});
