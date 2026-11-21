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

async function run() {
  try {
    console.log('Waiting for Vite preview server on http://localhost:4173...');
    await waitForServer(4173);
    console.log('Server is ready.');

    const targets = [
      { name: 'hero-1440.png', width: 1440, height: 900 },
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
