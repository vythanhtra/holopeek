// Toán dò mắt và lọc chuyển động của HoloPeek: thuần, không phụ thuộc DOM, test được bằng node.
//
// Hệ trục màn hình (theo hướng giao diện đang hiển thị): gốc ở tâm vùng hiển thị,
// x sang phải, y lên trên, z hướng ra phía người xem; đơn vị cm.

const SIN = [0, 1, 0, -1], COS = [1, 0, -1, 0];
const quarter = angle => ((Math.round(angle / 90) % 4) + 4) % 4;

/** Góc xoay giao diện, 0/90/180/270. 90 = đỉnh máy nằm bên trái người xem. */
export function normAngle(a) { return quarter(a || 0) * 90; }

/** Khung hình camera đã được trình duyệt xoay thẳng theo giao diện chưa (so tỷ lệ khung với màn). */
export function isUpright(vw, vh, W, H) { return (vw >= vh) === (W >= H); }

/**
 * Vị trí điểm giữa hai đồng tử trong hệ trục của khung hình camera.
 * a: sang phải của người xem, b: lên trên, z: khoảng cách tới camera; đơn vị cm.
 * L, R: mốc mống mắt (MediaPipe 468 / 473), toạ độ chuẩn hoá 0..1 của khung gốc (chưa lật gương).
 */
export function eyeFromLandmarks(L, R, vw, vh, { fov, ipd }) {
  const f = Math.max(vw, vh) / (2 * Math.tan(fov * Math.PI / 360));
  const ipdPx = Math.hypot((L.x - R.x) * vw, (L.y - R.y) * vh);
  const z = ipd * f / ipdPx;
  const mx = (L.x + R.x) / 2, my = (L.y + R.y) / 2;
  return { a: (0.5 - mx) * vw * z / f, b: (0.5 - my) * vh * z / f, z, ipdPx, f };
}

/**
 * Vị trí camera vật lý trong hệ trục màn hình. Camera nằm ở "đỉnh máy" (mép trên khi cầm dọc),
 * cách mép vùng hiển thị camOff cm ra phía ngoài (âm = nằm trong vùng hiển thị).
 */
export function cameraPos({ angle, W, H, camOff }) {
  const q = quarter(angle), ux = -SIN[q], uy = COS[q];
  const half = Math.abs(ux) * W / 2 + Math.abs(uy) * H / 2;
  return { x: ux * (half + camOff), y: uy * (half + camOff) };
}

/**
 * Đổi vị trí mắt từ hệ trục khung camera sang hệ trục màn hình.
 * compensate=false giữ cách tính cũ (luôn coi máy đang cầm dọc) để so sánh trước/sau.
 */
export function toScreen({ a, b, z }, { angle, upright, W, H, camOff, flipX, flipY, compensate }) {
  const q = compensate ? quarter(angle) : 0;
  // Khung chưa xoay theo giao diện thì vẫn nằm trong hệ trục tự nhiên (dọc) của máy: xoay nó theo góc giao diện.
  const r = upright ? 0 : q;
  let x = a * COS[r] - b * SIN[r], y = a * SIN[r] + b * COS[r];
  if (flipX) x = -x;
  if (flipY) y = -y;
  const c = cameraPos({ angle: q * 90, W, H, camOff });
  return { x: x + c.x, y: y + c.y, z };
}

/**
 * Đồng hồ cho bộ lọc, tính bằng giây, luôn tăng ngặt.
 * Không dùng mediaTime của khung camera: Safari iOS giữ nó đứng yên với camera trực tiếp,
 * làm bộ lọc coi mọi khung là trùng thời điểm và kẹt ở giá trị đầu.
 */
export function monoClock() {
  let last = -Infinity;
  return ms => { let t = ms / 1000; if (!(t > last)) t = last + 1e-3; last = t; return t; };
}

const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

/** One Euro filter (Casiez et al. 2012) cho một kênh. t tính bằng giây. */
export class OneEuro {
  constructor(minCutoff = 1, beta = 0.05, dCutoff = 1) {
    Object.assign(this, { minCutoff, beta, dCutoff });
    this.reset();
  }
  reset() { this.t = null; this.x = null; this.dx = 0; }
  filter(v, t) {
    if (this.t === null) { this.t = t; this.x = v; this.dx = 0; return v; }
    const dt = t - this.t;
    if (!(dt > 0)) return this.x;            // khung trùng hoặc lùi thời gian: giữ giá trị cũ
    this.t = t;
    const d = (v - this.x) / dt;
    this.dx += alpha(this.dCutoff, dt) * (d - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (v - this.x);
    return this.x;
  }
}

/** One Euro cho vector {x,y,z}. */
export class OneEuro3 {
  constructor(minCutoff, beta, dCutoff) { this.f = [0, 1, 2].map(() => new OneEuro(minCutoff, beta, dCutoff)); }
  set(minCutoff, beta) { for (const f of this.f) Object.assign(f, { minCutoff, beta }); }
  reset() { for (const f of this.f) f.reset(); }
  filter(p, t) {
    return { x: this.f[0].filter(p.x, t), y: this.f[1].filter(p.y, t), z: this.f[2].filter(p.z, t) };
  }
}
