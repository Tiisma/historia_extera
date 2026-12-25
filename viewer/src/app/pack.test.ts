import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  asKind, countFaults, faultsOfFact, faultsOfPeople, freshHandle, historyChanged, historyFile, newPeople, PackError,
  parseLoose, placed, pruned, readPack, sheetChanged, sheetFile, type FolderFile, type Pack, type PackFact,
} from './pack.ts';

const EXAMPLE = join(import.meta.dirname, '..', '..', '..', 'examples', 'peoples');
const folder = (root: string): FolderFile[] => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((one) => one.isFile())
  .map((one) => {
    const file = join(one.parentPath, one.name);
    return { path: `mine/${file.slice(root.length + 1).replaceAll('\\', '/')}`, text: async () => readFileSync(file, 'utf8') };
  });
const files = (all: Record<string, unknown>): FolderFile[] => Object.entries(all)
  .map(([path, value]) => ({ path, text: async () => (typeof value === 'string' ? value : JSON.stringify(value)) }));

const pack = (values: { tobbin?: object; marrow?: object; facts?: object[]; theirs?: object[] } = {}): Promise<Pack> => readPack(files({
  'pack.json': { format: 1, peoples: [
    { id: 'tobbin', name: 'Tobbin', appears: 200, capital: 'Dunmere', ...values.tobbin },
    { id: 'marrow', name: 'Marrow', appears: 100, ...values.marrow },
  ] },
  'history/tobbin.json': { people: 'tobbin', facts: values.facts ?? [] },
  'history/marrow.json': { people: 'marrow', facts: values.theirs ?? [] },
}));
const said = async (fact: object, facts: object[] = [], more: object = {}) => {
  const open = await pack({ facts, ...more });
  const people = open.peoples[0]!;
  return faultsOfFact(open, people, { id: 'x', ...fact } as PackFact, people.history.facts).map((fault) => fault.text);
};

test('the example opens, has no fault, and is saved as it was', async () => {
  const open = await readPack(folder(EXAMPLE));
  assert.deepEqual(open.peoples.map((one) => one.sheet.id), ['lampfolk', 'reedmen']);
  assert.deepEqual(open.lists, ['names/lampfolk.txt']);
  for (const people of open.peoples) {
    assert.equal(countFaults(faultsOfPeople(open, people)), 0);
    assert.ok(!sheetChanged(people) && !historyChanged(people));
  }
  const [lamps] = open.peoples;
  assert.ok(lamps!.comments);
  const written = parseLoose(readFileSync(join(EXAMPLE, 'history', 'lampfolk.json'), 'utf8'));
  assert.deepEqual(JSON.parse(historyFile(lamps!.history)), written);
  assert.equal(JSON.parse(sheetFile(lamps!.sheet)).name, 'Lampfolk');
});

test('comments and spare commas are read, and text that looks like them is kept', () => {
  assert.deepEqual(parseLoose('\ufeff{ // one\n "a": "x // y, }", /* two */ "b": [1, 2,], }'), { a: 'x // y, }', b: [1, 2] });
  assert.throws(() => parseLoose('{ "a": '));
});

test('a sheet of its own takes the place of the pack’s, or adds a people', async () => {
  const open = await readPack(files({
    'deep/pack.json': { peoples: [{ id: 'a', name: 'Old', government: 'monarchy', language: { names: 'n.txt', use: 'listOnly' } }] },
    'deep/a.sheet.json': { id: 'a', name: 'New', government: 'republic' },
    'deep/b.sheet.json': { id: 'b', name: 'Other' },
    'deep/adopted/one.json': { facts: { b: [{ id: 'taken', kind: 'text', at: -5, text: 'So.' }] } },
    'elsewhere/a.sheet.json': 'not even JSON',
  }));
  assert.deepEqual(open.peoples.map(({ sheet }) => [sheet.name, sheet.government]), [['New', 'Republic'], ['Other', undefined]]);
  assert.equal(open.peoples[1]!.adopted[0]!.kind, 'Text');
});

test('a folder that is not a pack is refused with the file named', async () => {
  const refused = (all: Record<string, unknown>) => assert.rejects(readPack(files(all)), PackError);
  await refused({ 'notes.json': {} });
  await refused({ 'pack.json': '{' });
  await refused({ 'pack.json': { peoples: 3 } });
  await refused({ 'pack.json': { peoples: [{ id: 'a' }] }, 'b.sheet.json': { id: 'c' } });
});

test('dates are checked as the engine checks them', async () => {
  const text = { kind: 'Text', text: 'So.' };
  assert.deepEqual(await said({ ...text, at: -900 }), []);
  assert.deepEqual(await said({ ...text, at: Number.NaN }), ['Give a year.']);
  assert.deepEqual(await said({ ...text }), ['Give a year.']);
  assert.deepEqual(await said({ ...text, at: 3 }), ['Nothing can be dated after the last year.']);
  assert.deepEqual(await said({ ...text, from: -10, to: -20 }), ['The last year must come after the first.']);
  assert.deepEqual(await said({ kind: 'Never', what: ['Revolt'] }), []);
  assert.deepEqual(await said({ kind: 'Plague', from: -20, to: -10 }), ['Give a year.']);
  assert.deepEqual(await said({ kind: 'Plague', at: -201 }), ['It is older than the people itself. Only what is told can be that old.']);
});

test('towns must stand when a fact names them', async () => {
  const town = { id: 't', kind: 'TownFounded', at: -100, name: 'Linnet' };
  const famine = { kind: 'Famine', from: -50, to: -48, name: 'Linnet', loss: 0.2 };
  assert.deepEqual(await said(famine, [town]), []);
  assert.deepEqual(await said({ ...famine, name: 'Dunmere' }), []);
  assert.deepEqual(await said(famine), ['“{town}” is neither the capital nor a town founded by then.']);
  assert.deepEqual(await said(famine, [town, { id: 'l', kind: 'TownLost', at: -60, name: 'Linnet' }]), ['“{town}” is lost by then (fact “{id}”).']);
});

test('reigns do not meet and their ranks rise', async () => {
  const quell = { id: 'q', kind: 'Ruler', from: -100, to: -80, name: 'Quell', rank: 2, text: 'So.' };
  const next = { kind: 'Ruler', from: -79, to: -60, name: 'Corrin', rank: 3, text: 'So.' };
  assert.deepEqual(await said(next, [quell]), []);
  assert.deepEqual(await said({ ...next, from: -90 }, [quell]), ['It overlaps the reign of {name} (fact “{id}”).']);
  assert.deepEqual(await said({ ...next, rank: 1 }, [quell]), ['Its rank does not follow that of fact “{id}”.']);
  assert.deepEqual(await said({ ...next, age: 12, dies: -70 }, [quell]),
    ['The age goes from 16 to 95.', 'They cannot die before the fact, nor after the last year.']);
});

test('wars and peaces are held against what either side forbids', async () => {
  const war = { kind: 'War', with: 'marrow', at: -50 };
  const never = (what: string, more = {}) => ({ id: 'n', kind: 'Never', what: [what], ...more });
  const barred = ['The written history of {name} rules it out (fact “{id}”).'];
  assert.deepEqual(await said(war), []);
  assert.deepEqual(await said({ ...war, at: -150 }), ['{name} has not appeared yet.']);
  assert.deepEqual(await said({ ...war, with: 'tobbin' }), ['Choose another people.']);
  assert.deepEqual(await said(war, [never('DeclareWar')]), barred);
  assert.deepEqual(await said(war, [], { theirs: [never('DeclareWar')] }), []);
  assert.deepEqual(await said(war, [], { theirs: [never('Contact', { with: 'tobbin' })] }), barred);
  assert.deepEqual(await said(war, [never('War', { from: -40, to: -30 })]), []);
  const peace = { kind: 'Peace', with: 'marrow', at: -45 };
  assert.deepEqual(await said(peace), ['It ends no written war between the two.']);
  assert.deepEqual(await said(peace, [], { theirs: [{ ...war, id: 'w', with: 'tobbin' }] }), []);
});

test('changing the kind leaves nothing the new kind would not read', () => {
  const ruler: PackFact = { id: 'r', kind: 'Ruler', from: -20, to: -10, name: 'Pellam', rank: 2, sex: 'Male', text: 'So.', source: 'p. 3' };
  assert.deepEqual(asKind(ruler, 'War'), { id: 'r', kind: 'War', at: -20, name: 'Pellam', text: 'So.', source: 'p. 3' });
  assert.deepEqual(asKind({ id: 'p', kind: 'Plague', at: -9 }, 'Prosperity'), { id: 'p', kind: 'Prosperity', from: -9, to: 0, factor: 1.3 });
});

test('small helpers', () => {
  assert.equal(freshHandle('Évêque d’Harrow', ['eveque-d-harrow']), 'eveque-d-harrow-2');
  assert.deepEqual(pruned({ a: '', b: { c: undefined }, d: [], e: false }), { e: false });
  assert.deepEqual(placed([1, 5, 3], 4, (one) => one), [1, 4, 5, 3]);
  const added = newPeople('Sorrel', []);
  assert.ok(sheetChanged(added) && !historyChanged(added));
});
