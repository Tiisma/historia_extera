import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { smaller } from '../../dev/minify-orogen.mjs';
import { languageChoice, type Reading } from './i18n/languageChoice.ts';

const KEY = 'historia-extera.language';

/** A browser's storage with one language saved, or none. */
function storage(t: TestContext, saved?: string) {
  const kept = new Map(saved ? [[KEY, saved]] : []);
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) },
  });
  t.after(() => before ? Object.defineProperty(globalThis, 'localStorage', before) : Reflect.deleteProperty(globalThis, 'localStorage'));
  t.mock.method(console, 'error', () => {});
  return kept;
}
const offline = () => Promise.reject(new Error('offline'));

test('a language that does not come leaves the choice of the reader saved', async (t) => {
  const kept = storage(t, 'fr'), seen: Reading[] = [];
  const choice = languageChoice((reading) => seen.push(reading), offline);
  assert.equal(choice.first, undefined);
  await choice.open();
  assert.deepEqual(seen, [{ language: 'en', failed: 'fr' }]);
  assert.equal(kept.get(KEY), 'fr');
});

test('a switch that fails keeps the page as it was, says so, and can be tried again', async (t) => {
  const kept = storage(t), seen: Reading[] = [];
  let online = false;
  const choice = languageChoice((reading) => seen.push(reading), () => online ? Promise.resolve() : offline());
  assert.equal(choice.first, 'en');
  await choice.choose('fr');
  online = true;
  await choice.choose('fr');
  assert.deepEqual(seen, [{ language: 'en', failed: 'fr' }, { language: 'fr', failed: undefined }]);
  assert.equal(kept.get(KEY), 'fr');
});

test('only a choice is saved, and the last one counts', async (t) => {
  const kept = storage(t), seen: Reading[] = [], coming: (() => void)[] = [];
  const choice = languageChoice((reading) => seen.push(reading), () => new Promise((come) => coming.push(come)));
  const opened = choice.open();
  coming.shift()!();
  await opened;
  assert.equal(kept.size, 0);

  const french = choice.choose('fr'), english = choice.choose('en');
  coming[1]();
  coming[0]();
  await Promise.all([french, english]);
  assert.deepEqual(seen.map(({ language }) => language), ['en', 'en']);
  assert.equal(kept.get(KEY), 'en');
});

test('with a bundler, French is fetched when it is wanted, and what is kept from it follows', async (t) => {
  let online = false, fetched = 0;
  const server = await createServer({
    root: fileURLToPath(new URL('../..', import.meta.url)),
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'the-network',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/lang/fr.json')) return;
        if (!online) throw new Error('offline');
        fetched++;
      },
    }],
  });
  t.after(() => server.close());
  const { isLanguage, loadLanguage, translate } = await server.ssrLoadModule('/src/app/i18n/translations.ts');
  const { frenchName } = await server.ssrLoadModule('/src/app/i18n/french.ts');

  assert.ok(isLanguage('fr'));
  assert.equal(translate('fr', 'nav.worlds'), 'Worlds');
  await assert.rejects(loadLanguage('fr'));
  assert.equal(frenchName('Second Siege of Przeg'), 'Second Siege of Przeg');

  online = true;
  await loadLanguage('fr');
  await loadLanguage('fr');
  assert.equal(fetched, 1);
  assert.equal(translate('fr', 'nav.worlds'), 'Mondes');
  assert.equal(frenchName('Second Siege of Przeg'), 'Deuxième siège de Przeg');
});

test('a minified module names the source of the site it is served by', async (t) => {
  const before = process.env.HISTORIA_SITE_SOURCE;
  t.after(() => before === undefined ? delete process.env.HISTORIA_SITE_SOURCE : process.env.HISTORIA_SITE_SOURCE = before);
  const module = '// A comment.\nexport const two = 1 + 1;\n';

  delete process.env.HISTORIA_SITE_SOURCE;
  assert.match(await smaller('a.js', module), /github\.com\/lalmei\/historia_extera\/tree\/main\/viewer\/public\/orogen \*\//);
  process.env.HISTORIA_SITE_SOURCE = 'https://example.org/mine';
  const small = await smaller('a.js', module);
  assert.match(small, /^\/\* Source and licences: https:\/\/example\.org\/mine\/tree\/main\/viewer\/public\/orogen \*\/\n/);
  assert.doesNotMatch(small, /A comment/);
  assert.match(await smaller('b.js', `/** Copyright somebody */\n${module}`), /^\/\*\* Copyright somebody \*\/\n/);
});
