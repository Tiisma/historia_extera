// Historia Extera, 2026-12-30, out of historia-land.js. The shape of a tile of the ground, as its mesh and its light take it.

export const RADIUS = 6371, TILE = 256, CELLS = 64;

const float = new Float32Array(1), bits = new Uint32Array(float.buffer);
/** A number as the graphics card's sixteen bits, for those between -65504 and 65504. */
export function half(x) {
    float[0] = x;
    const all = bits[0], sign = all >>> 16 & 0x8000, power = (all >>> 23 & 255) - 112, rest = all & 0x7fffff;
    if (power > 0) return sign | power << 10 | rest >>> 13;
    return power < -10 ? sign : sign | (rest | 0x800000) >>> 14 - power;
}

/** Heights at the corners of a tile's cells, in kilometres, with water level. Corners are shared with the tiles beside. */
export function heightsOf({ h, sea }) {
    const out = new Float32Array((CELLS + 1) ** 2), pixels = TILE / CELLS, w = TILE + 4;
    const high = i => sea[i] ? 0 : Math.max(0, h[i]);
    for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) {
        const at = (j * pixels + 1) * w + i * pixels + 1;
        out[j * (CELLS + 1) + i] = (high(at) + high(at + 1) + high(at + w) + high(at + w + 1)) / 4;
    }
    return out;
}

/** The slope of every pixel of a tile to the east and to the north, and whether it is water, for the light. */
export function slopesOf({ h, sea, wat }, { W, y0 }) {
    const w = TILE + 4, out = new Uint16Array(4 * TILE * TILE), pixelKm = 2 * Math.PI * RADIUS / W, wet = half(1);
    const level = new Float32Array(h.length);
    for (let i = 0; i < h.length; i++) if (!sea[i]) level[i] = h[i];
    const held = x => half(x < -50 ? -50 : x > 50 ? 50 : x);
    for (let y = 0; y < TILE; y++) {
        const narrow = Math.max(0.05, Math.sin(Math.PI * Math.min(1, Math.max(0, (y0 + y + 2.5) / (W / 2)))));
        for (let x = 0; x < TILE; x++) {
            const at = (y + 2) * w + x + 2, to = 4 * ((TILE - 1 - y) * TILE + x);
            if (sea[at] || wat[at] === 1 || wat[at] === 2) { out[to + 2] = wet; continue; }
            out[to] = held((level[at + 1] - level[at - 1]) / (2 * pixelKm * narrow));
            out[to + 1] = held((level[at - w] - level[at + w]) / (2 * pixelKm));
        }
    }
    return out;
}
