// Historia Extera, 2026-12-30. Tiles of the ground kept in the browser's own storage, so that a country seen before is
// there at once. What was looked at longest ago goes first when they take too much room. Everything in it can be drawn
// again, so any trouble with it is silent.

/** The most it holds, in bytes, and what is left once it was too much. */
export const LIMIT = 200e6;
const LEFT = 0.85 * LIMIT;
/** To be raised whenever historia-ground.js, historia-noise.js or historia-satellite.js draws anything otherwise. */
export const DRAWING = 1;
const NAME = 'historia-extera.ground', REST_MS = 1500, AT_ONCE = 8;
/** Where `uses` says when all was last thrown away. No tile has such a name. */
const EMPTIED = 'emptied';

const done = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});
const finished = change => new Promise((resolve, reject) => {
    change.oncomplete = () => resolve();
    change.onerror = change.onabort = () => reject(change.error);
});

let opened;
const open = () => opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
        request.result.createObjectStore('tiles');
        request.result.createObjectStore('uses');
    };
    request.onsuccess = () => {
        // Another page may want to change it, and this one then does without.
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
    };
    request.onerror = request.onblocked = () => reject(request.error);
});

/** The size of all that is kept, in bytes. */
export async function cellarSize() {
    try {
        const uses = await done((await open()).transaction('uses').objectStore('uses').getAll());
        return uses.reduce((sum, { size }) => sum + size, 0);
    } catch { return 0; }
}

export async function emptyCellar() {
    const change = (await open()).transaction(['tiles', 'uses'], 'readwrite');
    change.objectStore('tiles').clear();
    change.objectStore('uses').clear();
    // Workers still hold tiles they have yet to write. By this they know which of them came too early.
    change.objectStore('uses').put({ size: 0, at: Date.now() }, EMPTIED);
    await finished(change);
}

/** Lets go of what was used longest ago, when there is too much. */
async function sweep() {
    if (await cellarSize() <= LIMIT) return;
    const change = (await open()).transaction(['tiles', 'uses'], 'readwrite'), uses = change.objectStore('uses'), tiles = change.objectStore('tiles');
    const [keys, all] = await Promise.all([done(uses.getAllKeys()), done(uses.getAll())]);
    let size = all.reduce((sum, use) => sum + use.size, 0);
    for (const i of all.map((_, i) => i).sort((a, b) => all[a].at - all[b].at)) {
        if (size <= LEFT) break;
        if (keys[i] === EMPTIED) continue;
        size -= all[i].size;
        uses.delete(keys[i]);
        tiles.delete(keys[i]);
    }
    await finished(change);
}

/** A name for a relief, from all that is in it. */
export function nameOf(relief) {
    let a = 0x811c9dc5, b = 0x9e3779b1;
    const add = x => { a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ x ^ b >>> 15, 0x85ebca6b); };
    const read = part => {
        for (const key of Object.keys(part).sort()) {
            const value = part[key];
            if (ArrayBuffer.isView(value)) {
                const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
                add(bytes.length);
                let i = 0;
                for (; i + 4 <= bytes.length; i += 4) add(bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16 | bytes[i + 3] << 24);
                for (; i < bytes.length; i++) add(bytes[i]);
            } else if (value && typeof value === 'object') read(value);
            else add(Math.round(Number(value) || 0));
        }
    };
    read(relief);
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/**
 * The ground of a tile in few bytes. Heights go in 65,536 steps from the lowest to the highest, some centimetres each, and
 * like the colours as the difference from the place before, which is small and packs well.
 * @param {{ h: Float32Array, sea: Uint8Array, wat: Uint8Array, kind: Uint8Array, skin?: Uint8ClampedArray }} ground
 */
export async function pack({ h, sea, wat, kind, skin }) {
    const count = h.length;
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < count; i++) { if (h[i] < low) low = h[i]; if (h[i] > high) high = h[i]; }
    const step = (high - low) / 65535 || 1, out = new Uint8Array(12 + count * (skin ? 6 : 3)), head = new DataView(out.buffer);
    head.setFloat32(0, low, true);
    head.setFloat32(4, step, true);
    head.setUint32(8, count, true);
    for (let i = 0, before = 0; i < count; i++) {
        const at = Math.round((h[i] - low) / step), change = at - before & 0xffff;
        before = at;
        out[12 + i] = change >>> 8;
        out[12 + count + i] = change;
        out[12 + 2 * count + i] = sea[i] | wat[i] << 1 | kind[i] << 3;
    }
    if (skin) for (let c = 0; c < 3; c++) for (let i = 0, before = 0, to = 12 + (3 + c) * count; i < count; i++) {
        const at = skin[3 * i + c];
        out[to + i] = at - before;
        before = at;
    }
    return through(out, new CompressionStream('deflate-raw'));
}

/** @returns {Promise<{ h: Float32Array, sea: Uint8Array, wat: Uint8Array, kind: Uint8Array, skin?: Uint8ClampedArray }>} */
export async function unpack(packed) {
    const bytes = await through(packed, new DecompressionStream('deflate-raw')), head = new DataView(bytes.buffer);
    const low = head.getFloat32(0, true), step = head.getFloat32(4, true), count = head.getUint32(8, true), coloured = bytes.length > 12 + 3 * count;
    /** @type {{ h: Float32Array, sea: Uint8Array, wat: Uint8Array, kind: Uint8Array, skin?: Uint8ClampedArray }} */
    const out = { h: new Float32Array(count), sea: new Uint8Array(count), wat: new Uint8Array(count), kind: new Uint8Array(count) };
    for (let i = 0, at = 0; i < count; i++) {
        at = at + (bytes[12 + i] << 8 | bytes[12 + count + i]) & 0xffff;
        const flags = bytes[12 + 2 * count + i];
        out.h[i] = low + at * step;
        out.sea[i] = flags & 1;
        out.wat[i] = flags >>> 1 & 3;
        out.kind[i] = flags >>> 3;
    }
    if (!coloured) return out;
    const skin = out.skin = new Uint8ClampedArray(3 * count);
    for (let c = 0; c < 3; c++) for (let i = 0, at = 0, from = 12 + (3 + c) * count; i < count; i++) skin[3 * i + c] = at = at + bytes[from + i] & 255;
    return out;
}

/**
 * The tiles of one relief, or nothing where there is no such storage. Whoever writes makes all others wait who want to
 * read, so what is new is written in one go, once nothing has been asked for in a while.
 */
export function cellarOf(relief) {
    if (typeof indexedDB === 'undefined' || typeof CompressionStream === 'undefined') return;
    const world = `${DRAWING}:${nameOf(relief)}:`, used = new Map(), fresh = new Map();
    const keyOf = ({ W, x0, y0, skin }) => `${world}${W}:${x0}:${y0}${skin ? ':s' : ''}`;
    let resting;
    // The other workers of this relief write too, and tell each other what is there now.
    const others = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(NAME);
    // What there is, so that the many tiles never drawn before need not ask.
    const known = open().then(async store => new Set(await done(store.transaction('uses').objectStore('uses').getAllKeys(IDBKeyRange.bound(world, world + '\uffff')))))
        .catch(() => null);
    if (others) others.onmessage = async ({ data }) => {
        const all = await known;
        for (const key of data) if (key.startsWith(world)) all?.add(key);
    };
    async function write() {
        const uses = [...used], tiles = [...fresh];
        used.clear();
        fresh.clear();
        try {
            const change = (await open()).transaction(['tiles', 'uses'], 'readwrite', { durability: 'relaxed' }), at = Date.now();
            const kept = change.objectStore('tiles'), sizes = change.objectStore('uses');
            const [emptied, there] = await Promise.all([done(sizes.get(EMPTIED)), Promise.all(uses.map(([key]) => done(sizes.getKey(key))))]);
            const written = tiles.filter(([, { drawn }]) => !(drawn <= emptied?.at)), names = written.map(([key]) => key), wrote = new Set(names);
            for (const [key, { packed }] of written) kept.put(packed, key);
            // What was thrown away since it was read is not kept any more, and has no size.
            uses.forEach(([key, size], i) => { if (wrote.has(key) || there[i] !== undefined) sizes.put({ size, at }, key); });
            await finished(change);
            if (names.length) others?.postMessage(names);
            if (names.length) await sweep();
        } catch { /* they will be drawn again */ }
    }
    const rest = () => {
        clearTimeout(resting);
        if (fresh.size >= AT_ONCE) write(); else resting = setTimeout(write, REST_MS);
    };
    return {
        async take(win) {
            const key = keyOf(win), waiting = fresh.get(key), all = await known;
            if (!waiting && !all?.has(key)) return;
            try {
                const packed = waiting?.packed ?? await done((await open()).transaction('tiles').objectStore('tiles').get(key));
                if (!packed) return;
                used.set(key, packed.length);
                rest();
                return await unpack(packed);
            } catch { /* it can be drawn */ }
        },
        async put(win, ground) {
            const drawn = Date.now(), packing = pack(ground), all = await known;
            if (!all) return;
            const key = keyOf(win), packed = await packing;
            all.add(key);
            fresh.set(key, { packed, drawn });
            used.set(key, packed.length);
            rest();
        },
    };
}
