import fs from 'node:fs';
import path from 'node:path';

const LOCK_NAME = 'urus-chat-worker.lock';

export function lockPathFor(sessionsDir) {
  return path.join(sessionsDir, LOCK_NAME);
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function readLock(lockPath) {
  try {
    const raw = fs.readFileSync(lockPath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeLockExclusive(lockPath, payload) {
  const fd = fs.openSync(lockPath, 'wx');
  try {
    fs.writeFileSync(fd, payload, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

export function acquireProcessLock(sessionsDir, { pid = process.pid } = {}) {
  fs.mkdirSync(sessionsDir, { recursive: true });
  const lockPath = lockPathFor(sessionsDir);
  const payload = JSON.stringify({ pid, startedAt: new Date().toISOString() });

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      writeLockExclusive(lockPath, payload);
      return { ok: true, lockPath, pid };
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err;
      const existing = readLock(lockPath);
      const owner = Number(existing?.pid);
      if (owner === pid) {
        return { ok: true, lockPath, pid, reused: true };
      }
      if (pidAlive(owner)) {
        return { ok: false, reason: 'held', ownerPid: owner, lockPath };
      }
      try {
        fs.unlinkSync(lockPath);
      } catch {
        // proses lain mungkin sudah mengambil lock; ulangi
      }
    }
  }

  const leftover = readLock(lockPath);
  const owner = Number(leftover?.pid);
  if (pidAlive(owner) && owner !== pid) {
    return { ok: false, reason: 'held', ownerPid: owner, lockPath };
  }
  return { ok: false, reason: 'busy', lockPath };
}

export function releaseProcessLock(sessionsDir, { pid = process.pid } = {}) {
  const lockPath = lockPathFor(sessionsDir);
  const existing = readLock(lockPath);
  if (!existing) return false;
  if (Number(existing.pid) !== pid) return false;
  try {
    fs.unlinkSync(lockPath);
    return true;
  } catch {
    return false;
  }
}
