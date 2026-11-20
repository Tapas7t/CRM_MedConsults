import dns from 'node:dns';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

const URI_FILE_PATH = path.join(os.tmpdir(), 'medconsults_crm_test_uri.txt');

if (process.env.TEST_TARGET !== 'atlas') {
  let baseUri = process.env.MONGODB_MEMORY_SERVER_URI;
  if (!baseUri && fs.existsSync(URI_FILE_PATH)) {
    try {
      baseUri = fs.readFileSync(URI_FILE_PATH, 'utf-8').trim();
    } catch {
      // Ignore
    }
  }

  if (baseUri) {
    const workerId = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || '1';
    const url = new URL(baseUri);
    url.pathname = `/medconsults_test_worker_${workerId}`;
    process.env.TEST_MONGODB_URI = url.toString();
  }
}
