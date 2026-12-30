// Historia Extera, 2026-12-30. The one noise on the globe that historia-ground.js and historia-satellite.js draw with.

const hash = (x, y, z, s) => {
    let h = Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ Math.imul(z, 0xcb1ab31f) ^ s;
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d);
    h = Math.imul(h ^ h >>> 12, 0x297a2d39);
    return h ^ h >>> 15;
};

/** Numbers kept for each wave: its frequency, height and seed, the cell it was last asked for, and the slopes of its corners. */
const STEP = 30, CELL = 3, CORNERS = 6;

/** Waves to add up, each given as [waves to a kilometre, height, seed]. */
function waves(list) {
    const out = new Float64Array(STEP * list.length);
    list.forEach(([often, high, seed], q) => {
        out[STEP * q] = often;
        out[STEP * q + 1] = high;
        out[STEP * q + 2] = Math.imul(seed, 0x9e3779b1);
        out[STEP * q + CELL] = NaN;
    });
    return out;
}

/** The slope each corner of a cell gives the noise, by ten bits of its hash a direction. */
function corners(waves, at, i, j, k) {
    const s = waves[at + 2];
    waves[at + CELL] = i;
    waves[at + CELL + 1] = j;
    waves[at + CELL + 2] = k;
    for (let q = 0, to = at + CORNERS; q < 8; q++, to += 3) {
        const h = hash(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2), s);
        waves[to] = (h & 1023) - 511.5;
        waves[to + 1] = (h >>> 10 & 1023) - 511.5;
        waves[to + 2] = (h >>> 20 & 1023) - 511.5;
    }
}

/**
 * One wave at a place in space: smooth noise, about -1 to 1, with features about one unit wide. It is turned, so that no
 * grain follows the parallels. `at` is where the wave begins. Places asked for in turn mostly share a cell, and its corners
 * are looked up once.
 */
function wave(waves, at, X, Y, Z) {
    const x = 0.36 * X + 0.48 * Y - 0.8 * Z, y = -0.8 * X + 0.6 * Y, z = 0.48 * X + 0.64 * Y + 0.6 * Z;
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    if (waves[at + CELL] !== i || waves[at + CELL + 1] !== j || waves[at + CELL + 2] !== k) corners(waves, at, i, j, k);
    const a = x - i, b = y - j, c = z - k, a1 = a - 1, b1 = b - 1, c1 = c - 1, g = at + CORNERS;
    const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
    const n0 = waves[g] * a + waves[g + 1] * b + waves[g + 2] * c, n1 = waves[g + 3] * a1 + waves[g + 4] * b + waves[g + 5] * c;
    const n2 = waves[g + 6] * a + waves[g + 7] * b1 + waves[g + 8] * c, n3 = waves[g + 9] * a1 + waves[g + 10] * b1 + waves[g + 11] * c;
    const n4 = waves[g + 12] * a + waves[g + 13] * b + waves[g + 14] * c1, n5 = waves[g + 15] * a1 + waves[g + 16] * b + waves[g + 17] * c1;
    const n6 = waves[g + 18] * a + waves[g + 19] * b1 + waves[g + 20] * c1, n7 = waves[g + 21] * a1 + waves[g + 22] * b1 + waves[g + 23] * c1;
    const y0 = n0 + (n1 - n0) * u, y1 = n2 + (n3 - n2) * u, y2 = n4 + (n5 - n4) * u, y3 = n6 + (n7 - n6) * u;
    const z0 = y0 + (y1 - y0) * v, z1 = y2 + (y3 - y2) * v;
    return (z0 + (z1 - z0) * w) / 330;
}

/** All the waves together at a place. */
function sum(waves, X, Y, Z) {
    let total = 0;
    for (let at = 0; at < waves.length; at += STEP) {
        const often = waves[at];
        total += waves[at + 1] * wave(waves, at, X * often, Y * often, Z * often);
    }
    return total;
}

/** A single wave `km` long. */
export function single(km, seed) {
    const own = waves([[1, 1, seed]]);
    return (X, Y, Z) => wave(own, 0, X / km, Y / km, Z / km);
}

/** Waves at least so many pixels long are found at every fourth pixel and joined by a cubic, some thousandths of their height off. */
const LONG = 24, STRIDE = 4;

/** The cubic through four samples, for each quarter of the way between the middle two. */
const CUBIC = Array.from({ length: STRIDE }, (_, q) => {
    const t = q / STRIDE;
    return [-t * (t - 1) * (t - 2) / 6, (t + 1) * (t - 1) * (t - 2) / 2, -(t + 1) * t * (t - 2) / 2, (t + 1) * t * (t - 1) / 6];
});

/**
 * The noise of a window of the planet, row by row. The samples between which it is joined lie on the same places of the
 * planet for every window, so that windows agree where they meet.
 */
export function noiseOver({ W, x0, y0, w, h }, radius) {
    const left = Math.floor(x0 / STRIDE) - 1, top = Math.floor(y0 / STRIDE) - 1, pixelKm = 2 * Math.PI * radius / W;
    const across = Math.floor((x0 + w - 1) / STRIDE) + 3 - left, down = Math.floor((y0 + h - 1) / STRIDE) + 3 - top;
    const lines = [], cos = new Float64Array(across), sin = new Float64Array(across), between = new Float64Array(across);
    for (let i = 0; i < across; i++) {
        const longitude = ((left + i) * STRIDE + 0.5) / W * 2 * Math.PI;
        cos[i] = Math.cos(longitude);
        sin[i] = Math.sin(longitude);
    }
    /** One line of the window for what `at` gives at a place, once a row is asked for. */
    const lineOf = at => {
        const line = { at, samples: undefined, values: new Float64Array(w) };
        lines.push(line);
        return line.values;
    };
    const sampled = at => {
        const samples = new Float64Array(across * down);
        for (let j = 0; j < down; j++) {
            const latitude = (0.5 - ((top + j) * STRIDE + 0.5) / (W / 2)) * Math.PI, ring = Math.cos(latitude) * radius, Z = Math.sin(latitude) * radius;
            for (let i = 0; i < across; i++) samples[j * across + i] = at(cos[i] * ring, sin[i] * ring, Z);
        }
        return samples;
    };
    const isLong = ([often]) => 1 / often >= LONG * pixelKm;
    /** All of some waves together, as a function of a place and its column in the row last asked for. */
    const total = list => {
        const long = waves(list.filter(isLong)), short = waves(list.filter(one => !isLong(one)));
        if (!long.length) return (i, X, Y, Z) => sum(short, X, Y, Z);
        const line = lineOf((X, Y, Z) => sum(long, X, Y, Z));
        return short.length ? (i, X, Y, Z) => line[i] + sum(short, X, Y, Z) : i => line[i];
    };
    return {
        total,
        /** Crests where the noise turns, and spurs only on what already stands high. About -0.4 to 0.6. `bend` moves the place. */
        ridged(list, bend) {
            const each = list.map(one => {
                const own = waves([one]), often = one[0];
                if (!isLong(one)) return { own, often, high: one[1] };
                const still = waves(bend);
                return { high: one[1], line: lineOf((X, Y, Z) => {
                    const sway = sum(still, X, Y, Z);
                    return wave(own, 0, (X + sway) * often, (Y - sway) * often, (Z + sway) * often);
                }) };
            });
            const swaying = total(bend);
            return (i, X, Y, Z) => {
                const sway = swaying(i, X, Y, Z);
                let all = 0, above = 1;
                for (let q = 0; q < each.length; q++) {
                    const { line, own, often, high } = each[q];
                    let crest = 1 - Math.min(1, 1.7 * Math.abs(line ? line[i] : wave(own, 0, (X + sway) * often, (Y - sway) * often, (Z + sway) * often)));
                    crest *= crest;
                    all += high * above * (crest - 0.38);
                    above = Math.min(1, 0.25 + 1.4 * crest);
                }
                return all;
            };
        },
        /** Makes ready a row of the planet, which lies within the window. */
        row(y) {
            const j = Math.floor(y / STRIDE), [a, b, c, d] = CUBIC[y - j * STRIDE], from = (j - 1 - top) * across;
            for (const line of lines) {
                const { values } = line, samples = line.samples ??= sampled(line.at);
                for (let i = 0, at = from; i < across; i++, at++)
                    between[i] = a * samples[at] + b * samples[at + across] + c * samples[at + 2 * across] + d * samples[at + 3 * across];
                for (let i = 0, x = x0 - left * STRIDE; i < w; i++, x++) {
                    const at = x >> 2, near = CUBIC[x & 3];
                    values[i] = near[0] * between[at - 1] + near[1] * between[at] + near[2] * between[at + 1] + near[3] * between[at + 2];
                }
            }
        },
    };
}
