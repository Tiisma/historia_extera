// Historia Extera, 2026-12-30, out of historia-detail.js. How the ground of historia-ground.js is painted.
import { heightLutOf } from './v2/js/evolution/looks.js';
import { paintWindow } from './v2/js/evolution/finish-view.js';

const WATER = [30, 60, 110], LAKE = [46, 110, 170];
const lut = heightLutOf('relief');

// Wide pixels level the slopes that lie within them. The light makes up for some of it.
const steeper = W => 14 * (W / 4096) ** -0.35 + 6;

/**
 * The ways to see the ground: by height, or by country or as from space, under a sun in the north-west and with a dark sea.
 * Each gives what paintWindow takes, for a planet `W` wide and the window it paints.
 */
const LOOKS = {
    relief: () => ({ exaggeration: 20, lakes: true }),
    country: ({ kind }, { W, x0, y0, w }, palette) => ({
        exaggeration: steeper(W),
        lakes: true,
        colorAt(out, o, x, y, wet, light, _, km, lake) {
            const colour = wet ? WATER : lake ? LAKE : palette[kind[(y - y0) * w + ((x - x0) % W + W) % W] - 1];
            // Shelves are lighter than the deep, and the floor barely shows.
            const shade = lake ? 1 : wet ? (1 + 0.5 * Math.max(-1, km / 3)) * (0.7 + 0.3 * light) : Math.max(0.42, light);
            for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, colour[c] * shade);
            out[o + 3] = 255;
        },
    }),
    satellite: ({ skin }, { W, x0, y0, w }) => ({
        exaggeration: steeper(W),
        lakes: true,
        colorAt(out, o, x, y, wet, light, _, km, lake) {
            const at = 3 * ((y - y0) * w + ((x - x0) % W + W) % W), shade = wet || lake ? 1 : 0.25 + 0.82 * light;
            for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, skin[at + c] * shade);
            out[o + 3] = 255;
        },
    }),
};

/** Whether a look needs the colours of the ground as seen from space. */
export const fromSpace = look => look === 'satellite';

/**
 * A window of the ground as red, green, blue and full cover.
 * @param {'relief' | 'country' | 'satellite'} look
 * @param {number[][]} palette the colour of each of the twenty countries
 * @param shaded whether it has the light of the sun in it
 */
export function painted(look, palette, ground, win, shaded = true) {
    const out = new Uint8ClampedArray(4 * win.w * win.h);
    paintWindow(ground, win, out, lut, { ...LOOKS[look](ground, win, palette), shaded });
    return out;
}
