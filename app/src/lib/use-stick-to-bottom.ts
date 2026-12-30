'use client';

import { useCallback, useRef } from 'react';

/** Jarak dari bawah (px) yang masih dianggap "sedang di bawah". */
const NEAR_BOTTOM = 80;

/**
 * Menjaga daftar pesan tetap di bawah selama pengguna berada di dekat bawah.
 * Pasang `ref` pada kontainer scroll yang isinya dibungkus satu elemen, dan beri
 * kontainer `key` per percakapan agar tiap percakapan mulai lagi dari bawah.
 */
export function useStickToBottom() {
  const jumpRef = useRef<() => void>(() => {});

  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    let stick = true;
    let hidden = false;
    let top = 0;

    const toBottom = () => {
      el.scrollTop = el.scrollHeight;
      top = el.scrollTop;
    };

    const onScroll = () => {
      if (hidden || !el.clientHeight) return;
      if (el.scrollHeight - el.clientHeight - el.scrollTop <= NEAR_BOTTOM) stick = true;
      // Hanya gerakan ke atas yang melepas; isi yang bertambah tidak dihitung.
      else if (el.scrollTop < top) stick = false;
      top = el.scrollTop;
    };

    // Menangkap pesan baru, riwayat/gambar yang telat dimuat, perubahan tinggi
    // layar (keyboard, composer), dan panel yang disembunyikan lalu tampil lagi.
    const observer = new ResizeObserver(() => {
      if (!el.clientHeight) {
        hidden = true;
        return;
      }
      const reshown = hidden;
      hidden = false;
      if (stick) toBottom();
      else if (reshown) el.scrollTop = top;
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener('scroll', onScroll, { passive: true });

    jumpRef.current = () => {
      stick = true;
      toBottom();
    };
    toBottom();

    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', onScroll);
      jumpRef.current = () => {};
    };
  }, []);

  const jumpToBottom = useCallback(() => jumpRef.current(), []);

  return { ref, jumpToBottom };
}
