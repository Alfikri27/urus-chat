import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { acquireProcessLock, lockPathFor, releaseProcessLock } from './process-lock.mjs';

test('lock atomik menolak proses kedua yang masih hidup', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-lock-held-'));
  const first = acquireProcessLock(dir, { pid: process.pid });
  assert.equal(first.ok, true);
  const second = acquireProcessLock(dir, { pid: process.pid + 99999 });
  assert.equal(second.ok, false);
  assert.equal(second.reason, 'held');
  assert.equal(second.ownerPid, process.pid);
  assert.equal(releaseProcessLock(dir, { pid: process.pid }), true);
  const third = acquireProcessLock(dir, { pid: process.pid + 1 });
  assert.equal(third.ok, true);
  releaseProcessLock(dir, { pid: process.pid + 1 });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('lock milik proses yang sudah mati bisa diambil alih', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-lock-stale-'));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    lockPathFor(dir),
    JSON.stringify({ pid: 999999991, startedAt: '2026-12-29T00:00:00.000Z' }),
    'utf8'
  );
  const taken = acquireProcessLock(dir, { pid: process.pid });
  assert.equal(taken.ok, true);
  const parsed = JSON.parse(fs.readFileSync(lockPathFor(dir), 'utf8'));
  assert.equal(parsed.pid, process.pid);
  releaseProcessLock(dir, { pid: process.pid });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('folder sesi tes yang berbeda tidak saling mengunci', () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-lock-a-'));
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-lock-b-'));
  assert.equal(acquireProcessLock(a).ok, true);
  assert.equal(acquireProcessLock(b).ok, true);
  releaseProcessLock(a);
  releaseProcessLock(b);
  fs.rmSync(a, { recursive: true, force: true });
  fs.rmSync(b, { recursive: true, force: true });
});
