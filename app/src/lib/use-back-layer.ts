'use client';

import { useEffect, useRef } from 'react';
import { createBackStack } from './back-stack';

const KEY = '__urusDepth';
/** HP/tablet (termasuk Android) dan jendela sempit. Desktop lebar tetap seperti semula. */
const BACK_QUERY = '(max-width: 1279px), (pointer: coarse)';

let stack: ReturnType<typeof createBackStack> | null = null;

function getStack() {
  if (stack) return stack;
  const depthOf = (state: unknown) => Number((state as Record<string, unknown> | null)?.[KEY]) || 0;
  stack = createBackStack({
    depth: () => depthOf(window.history.state),
    // Salin state Next.js (App Router) agar Back tidak memuat ulang halaman.
    push: (depth) => window.history.pushState({ ...window.history.state, [KEY]: depth }, ''),
    go: (delta) => window.history.go(delta),
    enabled: () => window.matchMedia(BACK_QUERY).matches,
    schedule: (task) => window.setTimeout(task, 0),
  });
  window.addEventListener('popstate', (event) => stack?.popped(depthOf(event.state)));
  stack.sync();
  return stack;
}

/** Daftarkan lapisan yang harus ditutup oleh tombol Back selama `open` bernilai true. */
export function useBackLayer(open: boolean, close: () => unknown) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    const current = getStack();
    if (!open) return;
    return current.open(() => closeRef.current());
  }, [open]);
}
