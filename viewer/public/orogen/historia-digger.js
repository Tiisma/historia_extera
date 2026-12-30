// Historia Extera, 2026-12-30. The worker of historia-detail.js. It holds one relief, and draws and paints windows of its
// ground, so that the page only has to lay what is ready. Tiles it has drawn are kept on disk by historia-cellar.js.
import { groundOf } from './historia-ground.js';
import { painted, fromSpace } from './historia-looks.js';
import { levelled } from './historia-level.js';
import { heightsOf, slopesOf, CELLS, RADIUS, TILE } from './historia-shape.js';
import { cellarOf } from './historia-cellar.js';

let ground, palette, cellar;

/** The ground of a window, from the disk when it has been drawn before. */
async function dig(win) {
    // Whatever is a tile is asked for again. Bands and the surroundings of a town are not.
    const tile = win.w === TILE + 4 && win.h === TILE + 4 && !win.waters;
    const known = tile && await cellar?.take(win);
    if (known) return known;
    const drawn = ground(win);
    if (tile) cellar?.put(win, drawn);
    return drawn;
}

const picture = (pixels, w, h, ...part) => createImageBitmap(new ImageData(pixels, w, h), ...part);

const JOBS = {
    /** The ground itself, and its colours when a look is given. */
    async ground({ win, look }) {
        const out = await dig(win);
        return look ? { ...out, colours: painted(look, palette, out, win, false) } : out;
    },
    /** A tile of the relief: its heights, its slopes and its picture without any light. */
    async land({ win, look, towns }) {
        const out = await dig(win), level = levelled(out, win, towns, RADIUS, 2 * TILE / CELLS);
        return {
            high: heightsOf(level),
            slopes: slopesOf(level, win),
            picture: look && await picture(painted(look, palette, out, win, false), win.w, win.h),
        };
    },
    /** A tile of the map or the globe, with one pixel of its neighbours all round. */
    async tile({ win, look }) {
        return { picture: await picture(painted(look, palette, await dig(win), win), win.w, win.h, 1, 1, win.w - 2, win.h - 2) };
    },
    /** A band of the whole planet, which has a row more on either side for the slopes, and what is known of every `step`th place. */
    async band({ win, look, step }) {
        const { w, h } = win, rows = h - 2, out = ground(win), pixels = painted(look, palette, out, win);
        const count = w / step * rows / step, km = new Float32Array(count), sea = new Uint8Array(count), glint = new Uint8ClampedArray(4 * count).fill(255);
        for (let y = 0, to = 0; y < rows; y += step) for (let x = 0; x < w; x += step, to++) {
            const at = (y + 1) * w + x;
            km[to] = out.h[at];
            sea[to] = out.sea[at];
            if (!out.sea[at] && !out.wat[at]) glint[4 * to] = glint[4 * to + 1] = glint[4 * to + 2] = 0;
        }
        return { km, sea, glint, coast: out.sea.slice(w, w * (rows + 1)), picture: await picture(pixels, w, h, 0, 1, w, rows) };
    },
};

self.onmessage = async ({ data }) => {
    if (data.relief) {
        ({ palette } = data);
        ground = groundOf(data.relief);
        cellar = cellarOf(data.relief);
        return;
    }
    try {
        const out = await JOBS[data.job](data), moved = new Set();
        // The cellar has read what it keeps by now, so all of it can be handed over.
        for (const field of Object.values(out)) if (field instanceof ImageBitmap) moved.add(field); else if (ArrayBuffer.isView(field)) moved.add(field.buffer);
        self.postMessage({ out }, [...moved]);
    } catch (cause) {
        self.postMessage({ failed: String(cause?.message ?? cause) });
    }
};
