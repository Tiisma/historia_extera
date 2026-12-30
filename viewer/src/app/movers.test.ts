import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hordeOfEvent, type Horde } from './features/hordes.ts';
import { campsThrough, roundsOf, type HerdingCamp } from './features/nomads.ts';
import { hasMovers } from './movers.ts';
import type { World } from './store.ts';
import type { HistoryEvent } from './types.ts';

const horde = (homeId: string, fromYear: number, toYear: number | undefined, ...names: string[]): Horde => ({
  homeId, fromYear, toYear, memberIds: [homeId], chiefs: names.map((name) => ({ name, fromYear })),
});
const event = (kind: string, year: number, more: Partial<HistoryEvent>) => ({ kind, year, ...more }) as HistoryEvent;

test('an event leads to its horde, wherever the home ground stands in it', () => {
  const hordes = [horde('set:1', 100, 130, 'Ara'), horde('set:1', 130, 150, 'Bel', 'Cor'), horde('set:2', 100, undefined, 'Dun')];
  assert.equal(hordeOfEvent(hordes, event('HordeGathered', 100, { subject: 'set:1', data: { chief: 'Ara' } })), 0);
  assert.equal(hordeOfEvent(hordes, event('HordeStruck', 110, { subject: 'set:9', extra: ['set:2'], data: { chief: 'Dun' } })), 2);
  assert.equal(hordeOfEvent(hordes, event('HordePaid', 140, { subject: 'civ:3', object: 'set:1', data: { chief: 'Cor' } })), 1);
  // One ends the year the next begins, on the same ground.
  assert.equal(hordeOfEvent(hordes, event('HordeEnded', 130, { subject: 'set:1', data: { chief: 'Ara' } })), 0);
  assert.equal(hordeOfEvent(hordes, event('HordeGathered', 130, { subject: 'set:1', data: { chief: 'Bel' } })), 1);
  assert.equal(hordeOfEvent(hordes, event('HordeStruck', 200, { subject: 'set:9', extra: ['set:1'], data: { chief: 'Ara' } })), -1);
  assert.equal(hordeOfEvent(hordes, event('HerdersAway', 110, { subject: 'set:1' })), -1);
});

const camp: HerdingCamp = {
  townId: 'set:0', winterId: 'reg:1', fromYear: 10, settledYear: 90,
  years: [
    { fromYear: 10, quarters: ['reg:1', 'reg:2', 'reg:2', 'reg:1'] },
    { fromYear: 20, quarters: ['reg:1', 'reg:2', 'reg:2', 'reg:1'] },
    { fromYear: 40, quarters: ['reg:1', 'reg:1', 'reg:4', 'reg:1'] },
  ],
};

test('a round holds until another is made, and is told once', () => {
  assert.deepEqual(roundsOf(camp), [
    { fromYear: 10, toYear: 40, round: ['reg:1', 'reg:2', 'reg:1'] },
    { fromYear: 40, toYear: 90, round: ['reg:1', 'reg:4', 'reg:1'] },
  ]);
  assert.deepEqual(roundsOf({ ...camp, years: undefined }), []);
});

const stands = () => undefined;

test('a region knows who came through it, and when', () => {
  assert.deepEqual(campsThrough([camp], 'reg:2', 300, stands).map(({ fromYear, toYear }) => [fromYear, toYear]), [[10, 40]]);
  assert.deepEqual(campsThrough([{ ...camp, settledYear: undefined }], 'reg:4', 300, stands).map(({ fromYear, toYear }) => [fromYear, toYear]), [[40, 300]]);
  assert.deepEqual(campsThrough([camp], 'reg:9', 300, stands), []);
});

test('a community whose home ground was given up came no more', () => {
  const moving = { ...camp, settledYear: undefined };
  assert.equal(roundsOf(moving, 70).at(-1)!.toYear, 70);
  assert.equal(roundsOf(moving).at(-1)!.toYear, undefined);
  assert.deepEqual(campsThrough([moving], 'reg:4', 300, () => 70).map(({ fromYear, toYear }) => [fromYear, toYear]), [[40, 70]]);
  // One that settled down first had stopped by then.
  assert.equal(roundsOf(camp, 200).at(-1)!.toYear, 90);
});

test('the page is in the index only when there is somebody on it', () => {
  const world = (features: object) => ({ export: { features } }) as unknown as World;
  assert.equal(hasMovers(world({ hordes: {}, nomads: {} })), false);
  assert.equal(hasMovers(world({ nomads: { camps: [camp] } })), true);
});

test('every word is in both languages', () => {
  const [en, fr] = ['en', 'fr'].map((language) =>
    JSON.parse(readFileSync(new URL(`./i18n/lang/${language}.json`, import.meta.url), 'utf8')).movers as Record<string, string>);
  assert.deepEqual(Object.keys(fr), Object.keys(en));
  const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([slot]) => slot).sort();
  for (const key of Object.keys(en)) assert.deepEqual(slots(fr[key]), slots(en[key]), key);
  const page = readFileSync(new URL('./views/Movers.tsx', import.meta.url), 'utf8');
  for (const [, key] of page.matchAll(/\btr\('(\w+)'/g)) assert.ok(en[key], key);
  for (const key of Object.keys(en)) assert.ok(page.includes(`'${key}'`) || ['passThrough', 'ofRealm', 'campPage', 'flightPage'].includes(key), `${key} is not used`);
});
