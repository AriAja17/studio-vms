// Isolated, disposable PostgreSQL for the DB-09/DB-10 spike.
// Uses pinned embedded-postgres binaries; no system-level install or Docker.
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { existsSync, rmSync } from 'node:fs';
import { Socket } from 'node:net';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DATA_DIR = resolve(ROOT, '.tmp', 'pgdata');
const PORT = Number(process.env.SPIKE_PG_PORT ?? 55432);
const USER = 'vms_spike';
const PASSWORD = 'spike-only';
const DATABASE = 'vms_spike';
const URL = `postgresql://${USER}:${PASSWORD}@127.0.0.1:${PORT}/${DATABASE}`;

function build() {
  return new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: USER,
    password: PASSWORD,
    port: PORT,
    persistent: true,
    // npm install scripts may be disabled by policy; rebuild symlinks at runtime.
    autoRehydrateSymlinks: true,
  });
}

async function ensureDatabase() {
  const admin = new pg.Client({
    host: '127.0.0.1',
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: 'postgres',
  });
  await admin.connect();
  try {
    const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [DATABASE]);
    if (found.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${DATABASE}"`);
    }
  } finally {
    await admin.end();
  }
}

export async function startPostgres() {
  const instance = build();
  if (!existsSync(resolve(DATA_DIR, 'PG_VERSION'))) {
    await instance.initialise();
  }
  await instance.start();
  await ensureDatabase();
  return instance;
}

export async function stopPostgres(instance) {
  if (instance) await instance.stop();
}

export function config() {
  return { url: URL, port: PORT, user: USER, database: DATABASE, dataDir: DATA_DIR };
}

const command = process.argv[2] ?? 'start';

if (process.argv[1]?.endsWith('pg-dev.mjs')) {
  if (command === 'start') {
    await startPostgres();
    console.log(JSON.stringify({ action: 'started', ...config() }, null, 2));
  } else if (command === 'stop') {
    await stopPostgres(build());
    console.log(JSON.stringify({ action: 'stopped', port: PORT }, null, 2));
  } else if (command === 'reset') {
    await stopPostgres(build());
    rmSync(DATA_DIR, { recursive: true, force: true });
    await startPostgres();
    console.log(JSON.stringify({ action: 'reset', ...config() }, null, 2));
  } else if (command === 'status') {
    const reachable = await new Promise((done) => {
      const socket = new Socket();
      socket.setTimeout(2000);
      socket.on('connect', () => { socket.destroy(); done(true); });
      socket.on('error', () => done(false));
      socket.on('timeout', () => { socket.destroy(); done(false); });
      socket.connect(PORT, '127.0.0.1');
    });
    console.log(JSON.stringify({ action: 'status', port: PORT, reachable }, null, 2));
    if (!reachable) process.exitCode = 1;
  } else {
    console.error('Usage: node scripts/pg-dev.mjs start|stop|reset|status');
    process.exitCode = 2;
  }
}
