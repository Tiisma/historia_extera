import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { DataUtils } from '../../public/orogen/vendor/three/three.module.js';
import { DRAWING, nameOf, pack, unpack } from '../../public/orogen/historia-cellar.js';
import { groundOf } from '../../public/orogen/historia-ground.js';
import { half } from '../../public/orogen/historia-shape.js';
import { BIOME_ORDER } from './types.ts';

const w = 64, h = 32;
/** An island with a range across it, and a lake. */
const relief = () => {
  const heightM = new Float32Array(w * h), ocean = new Uint8Array(w * h), water = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const far = Math.hypot(x - 32, 2 * (y - 14)), at = y * w + x;
    heightM[at] = far < 18 ? 2400 - 120 * Math.abs(x - 32) : -150 * (far - 17);
    ocean[at] = Number(far >= 18);
  }
  water[14 * w + 24] = 1;
  return { w, h, heightM, ocean, water, cover: { w, h, kind: new Uint8Array(w * h).fill(BIOME_ORDER.indexOf('Grassland' as never)) }, rivers: Float32Array.of(0.5, 0.45, 0.62, 0.45, 0.6) };
};
const win = { W: 4096, x0: 1500, y0: 700, w: 260, h: 260, skin: true };

test('ground kept on the disk comes back as it was', async () => {
  const drawn = groundOf(relief())(win), packed = await pack(drawn), back = await unpack(packed);
  for (const field of ['sea', 'wat', 'kind', 'skin'] as const) assert.deepEqual(back[field], drawn[field], field);
  const range = Math.max(...drawn.h) - Math.min(...drawn.h);
  for (let i = 0; i < drawn.h.length; i++) assert.ok(Math.abs(back.h[i] - drawn.h[i]) <= range / 65535, `height ${i}`);
  assert.ok(packed.length < drawn.h.length * 10 * 0.5, `${packed.length} bytes`);
  assert.equal((await unpack(await pack({ ...drawn, skin: undefined }))).skin, undefined);
});

test('each relief has a name of its own', () => {
  const one = relief(), other = relief();
  assert.equal(nameOf(one), nameOf(other));
  other.heightM[700] += 1;
  assert.notEqual(nameOf(one), nameOf(other));
});

test('its waters alone are those of the whole ground', () => {
  const draw = groundOf(relief()), coast = { ...win, x0: 3070 }, whole = draw(coast), waters = draw({ ...coast, waters: true });
  assert.ok(whole.sea.includes(1) && whole.sea.includes(0));
  assert.deepEqual([waters.sea, waters.wat], [whole.sea, whole.wat]);
});

test('windows agree to the pixel where they meet', () => {
  const draw = groundOf(relief()), whole = draw(win), part = draw({ ...win, x0: 1557, y0: 801, w: 90, h: 70 });
  for (let y = 0; y < 70; y++) for (let x = 0; x < 90; x++) {
    const a = part.h[y * 90 + x], b = whole.h[(y + 101) * 260 + x + 57];
    assert.ok(Math.abs(a - b) < 1e-5, `${x}, ${y}: ${a} and ${b}`);
  }
});

test('slopes go to the graphics card in the bits it expects', () => {
  for (const x of [0, 1, -1, 0.5, 50, -50, 0.1, -0.003, 6e-5, 3e-6, 1e-9, Math.PI]) assert.equal(half(x), DataUtils.toHalfFloat(x), String(x));
});

test('readers are not left with ground that is drawn otherwise now', () => {
  const draw = groundOf(relief()), hash = createHash('sha256');
  for (const one of [win, { ...win, x0: 3070 }, { ...win, W: 65536, x0: 32700, y0: 14400 }]) {
    const { h, sea, wat, kind, skin } = draw(one);
    // To the metre, so that the last bits of a sine do not count.
    hash.update(Int32Array.from(h, km => Math.round(km * 1000)));
    for (const field of [sea, wat, kind, skin!]) hash.update(field);
  }
  assert.deepEqual([DRAWING, hash.digest('hex').slice(0, 16)], [1, '7a8a7c0b413bdf37'],
    'The ground has changed. Raise DRAWING in historia-cellar.js, then write both new values here.');
});
