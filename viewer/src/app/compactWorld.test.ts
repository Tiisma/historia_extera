import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { readWorldHeader } from '../../dev/world-generator.mjs';
import { CompactWorldError, onceRead, readCompactWorld, unread } from './compactWorld.mjs';
import { sameWorldFile } from './generate.ts';
import { JsonSectionError } from './jsonSections.ts';
import { isWorldFileName, readWorldJson } from './worldBody.ts';

// Written by the engine, whose tests hold it to the same two files.
const shared = (extension: string) => readFileSync(new URL(`../../../testdata/compact-world.${extension}`, import.meta.url));
const packed = shared('hxw');
const inflated = new Uint8Array(gunzipSync(packed));
const text = shared('json').toString('utf8');

/** The bytes in pieces of so many, and nothing after them. */
function pieces(bytes: Uint8Array, size: number) {
  let at = 0;
  return async () => (at < bytes.length ? bytes.subarray(at, (at += size)) : undefined);
}

test('a compact world reads the same as the JSON it was made from', async () => {
  for (const size of [1, 7, 1000, inflated.length]) {
    assert.equal(JSON.stringify(await readCompactWorld(pieces(inflated, size))), JSON.stringify(JSON.parse(text)));
  }
});

test('the page opens a compact world by its bytes, inflated on the way or not', async () => {
  for (const body of [packed, inflated]) {
    assert.deepEqual(await readWorldJson(new Response(body)), JSON.parse(text));
  }
  assert.ok(isWorldFileName('world.hxw'));
});

test('rows that name the same thing do not share what a reader may change', async () => {
  const world = (await readCompactWorld(pieces(inflated, 4096))) as any;
  world.events[0].extra.push('fig:9');
  assert.deepEqual(world.events[6].extra, ['fig:1', 'reg:2']);
});

test('sections nobody reads are passed over, and a reader may stop early', async () => {
  const seen: string[] = [];
  const world = await readCompactWorld(pieces(inflated, 64), {
    skip: new Set(['meta']),
    onSection: (key) => { seen.push(key); return key !== 'numbers'; },
  });
  assert.deepEqual(seen, ['schemaVersion', 'numbers']);
  assert.deepEqual(Object.keys(world), seen);
});

test('a world too long for the browser is refused before its sections are read', async () => {
  let lengths: number | undefined;
  await assert.rejects(
    readWorldJson(new Response(packed), { maxBytes: 1000, onTooLarge: (bytes) => { lengths = bytes; return new Error('too large'); } }),
    /too large/,
  );
  assert.equal(lengths, Buffer.byteLength(text));
});

test('a file cut short, damaged or from a later version is refused', async () => {
  for (let cut = 0; cut < inflated.length; cut += 11) {
    await assert.rejects(readCompactWorld(pieces(inflated.subarray(0, cut), 512)), CompactWorldError);
  }
  const later = inflated.slice();
  later[3]++;
  await assert.rejects(readCompactWorld(pieces(later, 512)), /version 2/);
  // As the page reports it.
  await assert.rejects(readWorldJson(new Response(gzipSync(inflated.subarray(0, 500)))), JsonSectionError);

  // Any one byte wrong either fails in these words or gives a document: it never hangs.
  for (let at = 4; at < inflated.length; at += 3) {
    const wrong = inflated.slice();
    wrong[at] ^= 0x55;
    try {
      await readCompactWorld(pieces(wrong, 4096));
    } catch (error) {
      assert.ok(error instanceof CompactWorldError, `byte ${at}: ${error}`);
    }
  }
});

test('lists left packed are read by the first row asked, and are fields like the others', async () => {
  const straight = JSON.parse(text);
  const [section, field] = Object.entries<any>(straight)
    .filter(([, rows]) => Array.isArray(rows) && rows.length > 1 && rows.every((row) => row && typeof row === 'object'))
    .flatMap(([name, rows]) => Object.keys(rows[0]).filter((key) => rows.every((row: any) => !(key in row) || Array.isArray(row[key]))).map((key) => [name, key]))[0];
  const open = async () => (await readCompactWorld(pieces(inflated, 4096), { later: { [section]: [field] } })) as any;

  const world = await open();
  assert.deepEqual(unread(world[section]), [field]);
  let followed = 0;
  onceRead(world[section], field, () => { followed++; });
  const rows = world[section].filter((row: any) => field in row);
  rows.at(-1)[field] = 'written';
  assert.deepEqual(unread(world[section]), [field]);
  assert.deepEqual(rows[0][field], straight[section].find((row: any) => field in row)[field]);
  assert.deepEqual(unread(world[section]), []);
  assert.equal(followed, rows.length);
  assert.equal(rows.at(-1)[field], 'written');

  assert.equal(JSON.stringify(await open()), JSON.stringify(straight));
  const copy = { ...(await open())[section][0] };
  assert.deepEqual(copy, straight[section][0]);
});

test('the library reads the front of a compact world as it reads any other', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'historia-compact-'));
  try {
    const file = path.join(folder, 'world-s42-y300-c3-z4096.hxw');
    await writeFile(file, packed);
    const header = await readWorldHeader(file);
    assert.equal(header.schemaVersion, 95);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('one world in two forms is one world', () => {
  assert.ok(sameWorldFile('world-s1-y300.hxw', 'world-s1-y300.json.gz'));
  assert.ok(sameWorldFile('world-s1-y300.json', 'world-s1-y300.json.gz'));
  assert.ok(!sameWorldFile('world-s1-y300.hxw', 'world-s1-y301.hxw'));
});
