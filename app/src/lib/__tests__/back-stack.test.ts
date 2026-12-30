import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBackStack } from '../back-stack';
import { contactPhone, HIDDEN_PHONE_LABEL, NO_PHONE_LABEL, toE164 } from '../phone';

/** History tiruan: go() asinkron seperti browser, popstate dikirim lewat flush(). */
function fake(enabled = true) {
  const tasks: Array<() => void> = [];
  const h = { entries: [0], index: 0, left: false };
  const stack = createBackStack({
    depth: () => h.entries[h.index],
    push: (d) => {
      h.entries.splice(h.index + 1, Infinity, d);
      h.index += 1;
    },
    go: (delta) => {
      tasks.push(() => {
        h.index += delta;
        stack.popped(h.entries[h.index]);
      });
    },
    enabled: () => enabled,
    schedule: (task) => tasks.push(task),
  });
  const flush = () => {
    while (tasks.length) tasks.shift()!();
  };
  const back = () => {
    if (h.index === 0) h.left = true;
    else {
      h.index -= 1;
      stack.popped(h.entries[h.index]);
    }
    flush();
  };
  return { h, stack, flush, back };
}

test('Back menutup lapisan paling atas satu per satu, lalu keluar dari daftar', () => {
  const { h, stack, flush, back } = fake();
  const closed: string[] = [];
  const off: Record<string, () => void> = {};
  for (const name of ['chat', 'panel', 'modal']) {
    off[name] = stack.open(() => {
      closed.push(name);
      off[name]();
    });
    flush();
  }
  assert.equal(h.index, 3);
  back();
  back();
  back();
  assert.deepEqual(closed, ['modal', 'panel', 'chat']);
  assert.equal(h.index, 0);
  assert.equal(h.left, false);
  back();
  assert.equal(h.left, true);
});

test('tutup lewat tombol UI tidak meninggalkan entry yatim; buka-tutup cepat tidak menggandakan', () => {
  const { h, stack, flush } = fake();
  // React Strict Mode: pasang, lepas, pasang dalam satu tick.
  stack.open(() => {})();
  const chat = stack.open(() => {});
  flush();
  assert.deepEqual(h.entries, [0, 1]);
  const modal = stack.open(() => {});
  flush();
  // Ganti modal: entry dipakai ulang.
  modal();
  const other = stack.open(() => {});
  flush();
  assert.equal(h.index, 2);
  other();
  chat();
  flush();
  assert.equal(h.index, 0);
});

test('lapisan yang menolak ditutup tetap punya entry history', () => {
  const { h, stack, flush, back } = fake();
  stack.open(() => false);
  flush();
  back();
  assert.equal(h.index, 1);
  assert.equal(h.left, false);
});

test('desktop lebar: tidak menambah entry history', () => {
  const { h, stack, flush } = fake(false);
  stack.open(() => {});
  flush();
  assert.deepEqual(h.entries, [0]);
});

test('nomor kontak: E.164, tersembunyi, dan tidak valid', () => {
  assert.equal(toE164('0812-3456-7890'), '+6281234567890');
  assert.equal(toE164('+62'), '');
  assert.equal(contactPhone({ phone: '+6281234567890' }).waLink, 'https://wa.me/6281234567890');
  for (const contact of [{ phone: '', lid: '1@lid' }, { phone: '123456789012@lid' }]) {
    assert.deepEqual(contactPhone(contact), { phone: '', label: HIDDEN_PHONE_LABEL, waLink: '' });
  }
  assert.equal(contactPhone({ phone: '+62' }).label, NO_PHONE_LABEL);
});
