import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normAngle, isUpright, eyeFromLandmarks, cameraPos, toScreen, OneEuro, OneEuro3, monoClock } from '../track.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const cfg = { fov: 70, ipd: 6.3 };
const base = { W: 6, H: 13, camOff: 0.5, flipX: false, flipY: false, compensate: true };

// Mắt cách nhau dx (toạ độ chuẩn hoá), tâm tại (cx, cy) trong khung gốc chưa lật gương.
const eyes = (cx, cy, dx = 0.1) => [{ x: cx + dx / 2, y: cy }, { x: cx - dx / 2, y: cy }];

test('normAngle đưa mọi góc về 0/90/180/270', () => {
  assert.deepEqual([0, 90, -90, 180, 270, 360, 450].map(normAngle), [0, 90, 270, 180, 270, 0, 90]);
  assert.equal(normAngle(undefined), 0);
});

test('isUpright so tỷ lệ khung camera với màn hình', () => {
  assert.equal(isUpright(480, 640, 6, 13), true);
  assert.equal(isUpright(640, 480, 13, 6), true);
  assert.equal(isUpright(480, 640, 13, 6), false);
});

test('khoảng cách tỉ lệ nghịch với độ dài IPD trên ảnh', () => {
  const a = eyeFromLandmarks(...eyes(0.5, 0.5, 0.1), 640, 480, cfg);
  const b = eyeFromLandmarks(...eyes(0.5, 0.5, 0.2), 640, 480, cfg);
  near(a.z / b.z, 2);
  near(a.a, 0); near(a.b, 0);
});

test('mặt ở giữa khung: mắt nằm ngay trước camera vật lý', () => {
  const e = eyeFromLandmarks(...eyes(0.5, 0.5), 480, 640, cfg);
  const p = toScreen(e, { ...base, angle: 0, upright: true });
  near(p.x, 0); near(p.y, 13 / 2 + 0.5);
});

test('dọc: người xem dịch sang phải của họ (ảnh gốc dịch sang trái) thì x dương', () => {
  const e = eyeFromLandmarks(...eyes(0.3, 0.5), 480, 640, cfg);
  assert.ok(toScreen(e, { ...base, angle: 0, upright: true }).x > 0);
});

test('dọc: người xem nâng đầu (ảnh gốc dịch lên) thì y tăng', () => {
  const lo = toScreen(eyeFromLandmarks(...eyes(0.5, 0.6), 480, 640, cfg), { ...base, angle: 0, upright: true });
  const hi = toScreen(eyeFromLandmarks(...eyes(0.5, 0.4), 480, 640, cfg), { ...base, angle: 0, upright: true });
  assert.ok(hi.y > lo.y);
});

test('camera vật lý đổi cạnh theo hướng xoay', () => {
  const W = 13, H = 6, camOff = 0.5;
  assert.deepEqual(cameraPos({ angle: 0, W: 6, H: 13, camOff }), { x: -0, y: 7 });
  const l = cameraPos({ angle: 90, W, H, camOff }); near(l.x, -7); near(l.y, 0);
  const r = cameraPos({ angle: 270, W, H, camOff }); near(r.x, 7); near(r.y, 0);
  const d = cameraPos({ angle: 180, W: 6, H: 13, camOff }); near(d.x, 0); near(d.y, -7);
});

test('ngang, khung đã xoay thẳng: không đảo trục, chỉ đổi vị trí camera', () => {
  const o = { ...base, W: 13, H: 6, angle: 90, upright: true };
  const c = toScreen(eyeFromLandmarks(...eyes(0.5, 0.5), 640, 480, cfg), o);
  near(c.x, -7); near(c.y, 0);
  const right = toScreen(eyeFromLandmarks(...eyes(0.3, 0.5), 640, 480, cfg), o);
  assert.ok(right.x > c.x, 'sang phải vẫn là x tăng');
  near(right.y, c.y);
  const up = toScreen(eyeFromLandmarks(...eyes(0.5, 0.4), 640, 480, cfg), o);
  assert.ok(up.y > c.y, 'lên trên vẫn là y tăng');
});

test('ngang, khung vẫn ở hệ dọc của máy: xoay lại để không đảo trục', () => {
  // Đỉnh máy ở bên trái (90°). Trong khung dọc, "sang phải của máy" (a>0) chỉ lên trên màn hình.
  const o = { ...base, W: 13, H: 6, angle: 90, upright: false };
  const c = toScreen(eyeFromLandmarks(...eyes(0.5, 0.5), 480, 640, cfg), o);
  const devRight = toScreen(eyeFromLandmarks(...eyes(0.3, 0.5), 480, 640, cfg), o);
  assert.ok(devRight.y > c.y); near(devRight.x, c.x);
  const devUp = toScreen(eyeFromLandmarks(...eyes(0.5, 0.4), 480, 640, cfg), o);
  assert.ok(devUp.x < c.x, 'đỉnh máy nằm bên trái màn hình'); near(devUp.y, c.y);
});

test('tắt bù xoay giữ cách tính cũ (camera luôn ở mép trên)', () => {
  const p = toScreen(eyeFromLandmarks(...eyes(0.5, 0.5), 640, 480, cfg), { ...base, W: 13, H: 6, angle: 90, upright: true, compensate: false });
  near(p.x, 0); near(p.y, 3.5);
});

test('đảo X / đảo Y chỉ đổi dấu phần dịch chuyển, không đổi vị trí camera', () => {
  const e = eyeFromLandmarks(...eyes(0.3, 0.4), 480, 640, cfg);
  const p = toScreen(e, { ...base, angle: 0, upright: true });
  const q = toScreen(e, { ...base, angle: 0, upright: true, flipX: true, flipY: true });
  near(p.x, -q.x); near(p.y - 7, -(q.y - 7));
});

test('One Euro: tín hiệu đứng yên được làm mượt, nhiễu giảm', () => {
  const f = new OneEuro(1, 0);
  let t = 0, maxDev = 0;
  for (let i = 0; i < 300; i++) {
    t += 1 / 30;
    const v = f.filter(10 + (i % 2 ? 0.5 : -0.5), t);
    if (i > 60) maxDev = Math.max(maxDev, Math.abs(v - 10));
  }
  assert.ok(maxDev < 0.25, `dao động còn ${maxDev}`);
});

test('One Euro: beta lớn bám chuyển động nhanh hơn (ít trễ hơn)', () => {
  const run = beta => {
    const f = new OneEuro(0.5, beta); let t = 0, v = 0;
    for (let i = 0; i < 10; i++) { t += 1 / 30; v = f.filter(i * 2, t); } // chạy 60 cm/s
    return 18 - v; // độ trễ so với giá trị thật
  };
  assert.ok(run(0.5) < run(0) / 2);
});

test('One Euro: bỏ qua khung trùng thời điểm, reset được', () => {
  const f = new OneEuro();
  f.filter(1, 1); f.filter(5, 1.1);
  const x = f.x;
  assert.equal(f.filter(100, 1.1), x);
  f.reset();
  assert.equal(f.filter(7, 0), 7);
});

test('OneEuro3 lọc độc lập từng trục và đổi tham số được', () => {
  const f = new OneEuro3(1, 0.05, 1);
  f.filter({ x: 0, y: 0, z: 30 }, 0);
  const p = f.filter({ x: 3, y: 0, z: 30 }, 1 / 30);
  assert.ok(p.x > 0 && p.x < 3); near(p.y, 0); near(p.z, 30);
  f.set(2, 0.3);
  assert.equal(f.f[2].minCutoff, 2); assert.equal(f.f[0].beta, 0.3);
});

test('monoClock luôn tăng ngặt kể cả khi nguồn thời gian đứng yên (mediaTime của Safari)', () => {
  const c = monoClock();
  const ts = [c(0), c(0), c(0), c(33), c(20), c(66)];
  for (let i = 1; i < ts.length; i++) assert.ok(ts[i] > ts[i - 1]);
  near(ts[3], 0.033); near(ts[5], 0.066);
});

test('hồi quy: nguồn thời gian đứng yên không làm bộ lọc kẹt', () => {
  const c = monoClock(), f = new OneEuro3(1, 0.05, 1);
  let p;
  for (let i = 0; i < 60; i++) p = f.filter({ x: i < 5 ? 1.7 : -3, y: 0, z: 30 }, c(0));
  assert.ok(p.x < 0, `bộ lọc vẫn kẹt ở ${p.x}`);
});
