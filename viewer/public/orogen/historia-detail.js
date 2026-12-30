// Historia Extera · World Orogen (GPL-3.0). Paints the ground of historia-ground.js: the whole planet once, and tiles of
// what the reader looks at closely, kept and laid by Orogen's own DetailTiles and TileLayers.
import { DetailTiles, SLOT, TILE } from './v2/js/evolution/detail-view.js';
import { fromSpace } from './historia-looks.js';
import { tilesFor } from './historia-ways.js';

export const WIDTH = 4096, HEIGHT = WIDTH / 2;
const SEA = 2048, IDLE_MS = 30_000;
/** What nobody looks at yet, but will be asked for. */
const LATER = 1e6;

/** Workers that each hold one relief and draw and paint windows of it, the first in order first. They go when left idle. */
class Diggers {
    constructor(relief, palette) {
        this.held = { relief, palette };
        // One for each whole core, which most processors count twice. More of them only get in each other's way.
        this.most = Math.max(1, Math.min(8, Math.round((navigator.hardwareConcurrency || 4) / 2)));
        this.waiting = [];
        this.idle = [];
        this.busy = new Set();
    }

    /** One of the jobs of historia-digger.js. Those without a place in the order come last. */
    run(job, win, { signal, ticket = null, ...more } = {}) {
        return new Promise((resolve, reject) => {
            this.waiting.push({ asked: { job, win, ...more }, signal, ticket, resolve, reject });
            this.next();
        });
    }

    next() {
        clearTimeout(this.rest);
        while (this.waiting.length) {
            const worker = this.idle.pop() ?? (this.busy.size < this.most ? this.hire() : undefined);
            if (!worker) return;
            const order = ({ ticket }) => ticket?.order ?? Infinity;
            const job = this.waiting.reduce((best, one) => order(one) < order(best) ? one : best);
            this.waiting.splice(this.waiting.indexOf(job), 1);
            if (job.signal?.aborted) {
                this.idle.push(worker);
                job.reject(new DOMException('No longer wanted', 'AbortError'));
                continue;
            }
            this.busy.add(worker);
            worker.onmessage = ({ data: { out, failed } }) => {
                this.done(worker);
                if (out) job.resolve(out); else job.reject(new Error(failed));
                this.next();
            };
            worker.onerror = event => {
                this.busy.delete(worker);
                worker.terminate();
                job.reject(new Error(event.message || 'The ground worker stopped'));
                this.next();
            };
            worker.postMessage(job.asked);
        }
        if (!this.busy.size) this.rest = setTimeout(() => { for (const worker of this.idle.splice(0)) worker.terminate(); }, IDLE_MS);
    }

    done(worker) { this.busy.delete(worker); this.idle.push(worker); }

    hire() {
        const worker = new Worker(new URL('./historia-digger.js', import.meta.url), { type: 'module' });
        worker.postMessage(this.held);
        return worker;
    }
}

/**
 * @param relief what historia-ground.js draws from
 * @param {number[][]} palette the colour of each of the twenty countries
 * @returns {{ show(name: 'relief' | 'country' | 'satellite', signal?: AbortSignal): Promise<object>, borders(squares: object): Promise<object> }}
 */
export function detailed(relief, palette) {
    const diggers = new Diggers(relief, palette), shown = new Map();
    let land;
    return {
        async show(name, signal) {
            const known = shown.get(name);
            if (known) return known;
            // The borders are found on the ground of this one, so once begun it is always finished, and only once.
            const always = name === 'country', drawn = whole(diggers, name, always ? undefined : signal).then(({ surface, sea, ground }) => {
                land ??= ground;
                return { surface, sea, fine: tilesOf(relief, diggers, name) };
            });
            if (always) {
                shown.set(name, drawn);
                drawn.catch(() => shown.delete(name));
                return drawn;
            }
            const picture = await drawn;
            shown.set(name, picture);
            return picture;
        },
        /** Windows of the ground for historia-land.js and for the towns, in the colours of a look unless it is another layer's. */
        land(look) {
            const of = win => ({ ...win, skin: fromSpace(look) });
            return {
                space: fromSpace(look),
                /** Heights, waters and kinds, and with a look the `colours` without any light. */
                dig: (win, signal, ticket) => diggers.run('ground', of(win), { signal, ticket, look }),
                /** Only what is sea and lake. */
                waters: (win, signal, ticket) => diggers.run('ground', { ...win, waters: true }, { signal, ticket }),
                /** A tile as historia-land.js lays it: { high, slopes, picture }, level where a town stands. */
                tile: (win, towns, signal, ticket) => diggers.run('land', of(win), { signal, ticket, look, towns }),
            };
        },
        /** The shapes historia-borders.js gives the squares of the chronicle. */
        async borders(squares) {
            if (!land) await this.show('country');
            return once('./historia-borders.js', { ...land, squares, rivers: relief.rivers ?? new Float32Array() });
        },
        /** The lines historia-ways.js finds for the ways of the chronicle, which are given in the order they were first used. */
        async ways(lines, towns) {
            const tiles = await Promise.all(tilesFor(lines).map(async win => [win.key, await diggers.run('ground', win)]));
            return once('./historia-ways.js', { tiles, lines, towns, rivers: relief.rivers ?? new Float32Array() },
                tiles.flatMap(([, tile]) => Object.values(tile).map(field => field.buffer)));
        },
    };
}

/** One answer from a worker of its own. */
function once(file, message, moved = []) {
    const worker = new Worker(new URL(file, import.meta.url), { type: 'module' });
    return new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = event => reject(new Error(event.message || `${file} stopped`));
        worker.postMessage(message, moved);
    }).finally(() => worker.terminate());
}

/** The planet painted band by band as its ground arrives, its sea for the sun's glint, and the ground borders follow. */
async function whole(diggers, look, signal) {
    const sheet = (width) => Object.assign(document.createElement('canvas'), { width, height: width / 2 });
    const surface = sheet(WIDTH), sea = sheet(SEA), ctx = surface.getContext('2d'), rows = 32, step = WIDTH / SEA;
    const mask = new ImageData(SEA, SEA / 2), coast = new Uint8Array(WIDTH * HEIGHT);
    const half = { w: SEA, h: SEA / 2, km: new Float32Array(SEA * SEA / 2), sea: new Uint8Array(SEA * SEA / 2) };
    await Promise.all(Array.from({ length: HEIGHT / rows }, async (_, band) => {
        // A row more on either side for the slopes.
        const win = { W: WIDTH, x0: 0, y0: band * rows - 1, w: WIDTH, h: rows + 2, skin: fromSpace(look) };
        const part = await diggers.run('band', win, { signal, look, step, ticket: { order: LATER + band } });
        ctx.drawImage(part.picture, 0, band * rows);
        part.picture.close();
        coast.set(part.coast, band * rows * WIDTH);
        const to = band * rows / step * SEA;
        half.km.set(part.km, to);
        half.sea.set(part.sea, to);
        mask.data.set(part.glint, 4 * to);
    }));
    signal?.throwIfAborted();
    sea.getContext('2d').putImageData(mask, 0, 0);
    return { surface, sea, ground: { land: half, coast } };
}

/** The ground in tiles, painted one way. */
function tilesOf(moment, diggers, look) {
    // What DetailTiles asks of a service.
    const service = {
        source: () => null,
        run: (_, win, signal, ticket) => diggers.run('tile', { ...win, skin: fromSpace(look) }, { signal, ticket, look }),
    };
    const tiles = new DetailTiles(service, { keep: 260, most: 120, maxLevel: 9, maxSpan: 15 });
    return {
        tiles,
        /** Ask for the tiles of a view: its places as [longitude, latitude] or null, and its height in device pixels. */
        want: (places, pixels) => tiles.want(moment, 0, places, pixels, WIDTH),
        /** Drop what nobody waits for any more. */
        rest() { tiles.onTile = null; tiles.want(moment, 0, [null], 0, WIDTH); },
        /** A drawn tile as a canvas of SLOT pixels: the tile, and one pixel of its neighbours all round. */
        paint(tile) {
            if (tile.canvas) return tile.canvas;
            const canvas = document.createElement('canvas'), { picture } = tile.data;
            canvas.width = canvas.height = SLOT;
            canvas.getContext('2d').drawImage(picture, 0, 0);
            picture.close();
            return tile.canvas = canvas;
        },
        /** Every painted tile up to the level the view asks for, coarse ones first, so that finer ones cover them. */
        painted() {
            const level = tiles.range?.L ?? -1, out = [];
            for (const tile of tiles.tiles.values()) if (tile.data && tile.L <= level) out.push(tile);
            return out.sort((a, b) => a.L - b.L);
        },
        size: { tile: TILE, slot: SLOT },
    };
}
