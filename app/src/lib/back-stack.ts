/**
 * Tumpukan lapisan (percakapan, panel, modal, menu) yang disinkronkan dengan history browser
 * supaya tombol Back Android menutup lapisan paling atas, bukan keluar dari aplikasi.
 *
 * Entry history hanya penanda kedalaman: jumlah entry disamakan dengan jumlah lapisan terbuka.
 * Penyamaan ditunda satu tick, jadi tutup-lalu-buka (ganti modal, React Strict Mode) tidak
 * menambah atau menghapus entry, dan penutupan lewat tombol UI tidak meninggalkan entry yatim.
 */
export interface BackStackEnv {
  depth: () => number;
  push: (depth: number) => void;
  go: (delta: number) => void;
  enabled: () => boolean;
  schedule: (task: () => void) => void;
}

/** close() mengembalikan false bila lapisan menolak ditutup (mis. sedang memproses). */
type Layer = { close: () => unknown };

export function createBackStack(env: BackStackEnv) {
  let layers: Layer[] = [];
  let current = env.depth();
  let pending = false;
  let queued = false;

  function reconcile() {
    queued = false;
    if (pending) return;
    const target = env.enabled() ? layers.length : 0;
    while (current < target) env.push(++current);
    if (current > target) {
      pending = true;
      env.go(target - current);
    }
  }

  function sync() {
    if (queued) return;
    queued = true;
    env.schedule(reconcile);
  }

  return {
    sync,
    open(close: () => unknown) {
      const layer = { close };
      layers.push(layer);
      sync();
      return () => {
        layers = layers.filter((item) => item !== layer);
        sync();
      };
    },
    /** Dipanggil pada popstate dengan kedalaman entry tujuan. */
    popped(depth: number) {
      const ours = pending;
      pending = false;
      current = depth;
      if (!ours && env.enabled() && depth < layers.length) {
        const closing = layers.splice(depth);
        const refused = [...closing].reverse().filter((layer) => layer.close() === false);
        layers.push(...refused.reverse());
      }
      sync();
    },
  };
}
