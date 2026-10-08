#!/usr/bin/env node

/**
 * Dartify Local Standalone Hub Runner (Path B)
 * Boots the server on 0.0.0.0:8080, detects LAN IP, and prints zero-config pairing info.
 */

import os from 'os';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const port = process.env.PORT || process.argv[2] || 8080;
const host = '0.0.0.0';

// Detect LAN IPv4 addresses
function getPrimaryLanIp() {
  const interfaces = os.networkInterfaces();
  const validIps = [];

  for (const [name, netList] of Object.entries(interfaces)) {
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        validIps.push({ name, address: net.address });
      }
    }
  }

  const wifi = validIps.find(
    (i) =>
      (i.address.startsWith('192.168.') || i.address.startsWith('10.')) &&
      (i.name.includes('en0') || i.name.includes('wlan') || i.name.includes('Wi-Fi'))
  );
  if (wifi) return wifi.address;

  const home = validIps.find((i) => i.address.startsWith('192.168.'));
  if (home) return home.address;

  const classA = validIps.find((i) => i.address.startsWith('10.'));
  if (classA) return classA.address;

  return validIps[0]?.address || '127.0.0.1';
}

const lanIp = getPrimaryLanIp();
const lanUrl = `http://${lanIp}:${port}`;
const localUrl = `http://localhost:${port}`;
const mDnsUrl = `http://dartify.local:${port}`;

console.log('\n' + '='.repeat(68));
console.log('   🎯  DARTIFY LOCAL HUB — OFFLINE TOURNAMENT SERVER  🎯');
console.log('='.repeat(68));
console.log(`  Mode:           LOCAL STANDALONE HUB (Offline-First / Path B)`);
console.log(`  Local Host:     ${localUrl}`);
console.log(`  Venue LAN IP:   ${lanUrl}`);
console.log(`  mDNS Address:   ${mDnsUrl}`);
console.log(`  Port:           ${port} (Listening on 0.0.0.0)`);
console.log('-'.repeat(68));
console.log('  📱  PLAYER SCORERS:  Open ' + lanUrl + ' on smartphone browser');
console.log('  📺  TV SCOREBOARD:   Open ' + lanUrl + '/tv on TV or HDMI browser');
console.log('  ⚡  LATENCY:         < 20ms within local Wi-Fi / Hotspot');
console.log('  🌐  INTERNET:        100% immune to basement disconnects');
console.log('='.repeat(68) + '\n');

// Determine which server file to run:
// 1. Next.js standalone build (.next/standalone/server.js) if built
// 2. Or fallback to 'next start -p <port> -H 0.0.0.0'
const standaloneServerPath = path.join(projectRoot, '.next', 'standalone', 'server.js');
const hasStandalone = fs.existsSync(standaloneServerPath);

const env = {
  ...process.env,
  PORT: String(port),
  HOSTNAME: host,
};

let serverProcess;

if (hasStandalone) {
  console.log(`🚀 Starting optimized standalone server (.next/standalone/server.js)...`);
  serverProcess = spawn('node', [standaloneServerPath], {
    cwd: path.join(projectRoot, '.next', 'standalone'),
    env,
    stdio: 'inherit',
  });
} else {
  console.log(`⚡ Standalone bundle not found yet. Running Next.js server on 0.0.0.0:${port}...`);
  serverProcess = spawn('npx', ['next', 'start', '-p', String(port), '-H', host], {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  });
}

serverProcess.on('error', (err) => {
  console.error('Failed to start Dartify Local Hub:', err);
  process.exit(1);
});

process.on('SIGINT', () => {
  console.log('\nShutting down Dartify Local Hub...');
  serverProcess.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  serverProcess.kill('SIGTERM');
  process.exit(0);
});
