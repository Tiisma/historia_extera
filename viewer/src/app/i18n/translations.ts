import en from './lang/en.json' with { type: 'json' };

export type Language = string;
export type TranslationKey = string;

export interface LanguageOption {
  code: Language;
  name: string;
  nativeName: string;
}

interface LanguageFile {
  name: string;
  nativeName: string;
  [namespace: string]: unknown;
}

/** English is what a text falls back on, so it is always there. Any other catalog is fetched when a reader wants it. */
const languages: Record<Language, LanguageFile> = { en };
const catalogs: Record<Language, () => Promise<LanguageFile>> = {};
if (import.meta.env) {
  const files = import.meta.glob<LanguageFile>(['./lang/*.json', '!./lang/en.json'], { import: 'default' });
  for (const [path, load] of Object.entries(files)) catalogs[path.split('/').at(-1)!.replace(/\.json$/, '')] = load;
} else {
  // Tests run without a bundler, and read any language at any time.
  languages.fr = (await import('./lang/fr.json', { with: { type: 'json' } })).default;
}

const followers = new Set<(language: Language) => void>();

/** Calls `follow` whenever a catalog has come, for what is worked out from one and kept. */
export function whenLanguageComes(follow: (language: Language) => void) {
  followers.add(follow);
}

/** Fetches the catalog of a language, once. */
export async function loadLanguage(language: Language): Promise<void> {
  if (!isLanguage(language)) throw new Error(`Unknown language: ${language}`);
  if (languages[language]) return;
  const file: unknown = await catalogs[language]();
  if (!isLanguageFile(file)) throw new Error(`Invalid language catalog: ${language}`);
  languages[language] = file;
  for (const follow of followers) follow(language);
}

const fallbackLanguage = 'en';

/** A name of a language, in that language or another, as a title: "Français". */
const nameIn = (language: Language, reader: Language) => {
  const name = new Intl.DisplayNames([reader], { type: 'language' }).of(language) ?? language;
  return name.charAt(0).toLocaleUpperCase(reader) + name.slice(1);
};

export function availableLanguages(): LanguageOption[] {
  return [...new Set([...Object.keys(languages), ...Object.keys(catalogs)])]
    // A catalog says its own name, but is not fetched for that.
    .map((code) => ({ code, name: languages[code]?.name ?? nameIn(code, 'en'), nativeName: languages[code]?.nativeName ?? nameIn(code, code) }))
    .sort((left, right) => left.nativeName.localeCompare(right.nativeName));
}

function isLanguageFile(value: unknown): value is LanguageFile {
  if (typeof value !== 'object' || value === null) return false;
  const file = value as Record<string, unknown>;
  if (typeof file.name !== 'string' || typeof file.nativeName !== 'string') return false;
  return Object.entries(file)
    .filter(([key]) => key !== 'name' && key !== 'nativeName')
    .every(([, translations]) => isTranslationTree(translations));
}

function isTranslationTree(value: unknown): boolean {
  if (typeof value === 'string') return true;
  if (Array.isArray(value)) return value.every(isTranslationTree);
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).every(isTranslationTree);
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (Object.hasOwn(languages, value) || Object.hasOwn(catalogs, value));
}

export function translate(
  language: Language,
  key: TranslationKey,
  values?: Readonly<Record<string, string | number | undefined>>,
): string {
  return interpolate(translateIn(language, 'ui', key), values);
}

export function translateIn(
  language: Language | undefined,
  namespace: string,
  key: string,
  values?: Readonly<Record<string, string | number | undefined>>,
): string {
  const localized = lookup(languages[language ?? fallbackLanguage]?.[namespace], key);
  if (localized !== undefined) return interpolate(localized, values);

  const fallback = lookup(languages[fallbackLanguage]?.[namespace], key);
  return interpolate(fallback ?? key, values);
}

/** The locale numbers are written in. English keeps following the browser. */
export function numberLocale(language: Language | undefined): string | undefined {
  return language === 'fr' ? 'fr-FR' : undefined;
}

/** A sentence cut where it names an entity, so a view can link it. */
export type LinkedPart = { type: 'text'; text: string } | { type: 'entity'; id: string };

/** Like `translateIn`, for a template that names entities as `<<name>>`. */
export function translateLinked(
  language: Language | undefined,
  namespace: string,
  key: string,
  values: Readonly<Record<string, string | number | undefined>> | undefined,
  linkedEntities: Readonly<Record<string, string>>,
): LinkedPart[] {
  const localized = translateIn(language, namespace, key, values);
  const parts: LinkedPart[] = [];
  const token = /<<([a-zA-Z0-9_]+)>>/g;
  let cursor = 0;

  for (const match of localized.matchAll(token)) {
    const index = match.index;
    if (index > cursor) parts.push({ type: 'text', text: localized.slice(cursor, index) });
    const id = linkedEntities[match[1]];
    if (!id) throw new Error(`missing linked entity for ${namespace} template ${key}: ${match[1]}`);
    parts.push({ type: 'entity', id });
    cursor = index + match[0].length;
  }

  if (cursor < localized.length) parts.push({ type: 'text', text: localized.slice(cursor) });
  return parts;
}

export function translationsIn(language: Language, namespace: string): Readonly<Record<string, string>> {
  const localized = languages[language]?.[namespace];
  return isStringRecord(localized) ? localized : {};
}

/** A whole namespace, nested groups included, for callers that match against its keys. */
export function translationTree(language: Language, namespace: string): Readonly<Record<string, unknown>> {
  const tree = languages[language]?.[namespace];
  return typeof tree === 'object' && tree !== null ? tree as Record<string, unknown> : {};
}

function interpolate(
  message: string,
  values?: Readonly<Record<string, string | number | undefined>>,
): string {
  if (!values) return message;
  return message.replace(/\{([a-zA-Z0-9_]+)\}/g, (placeholder, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : placeholder,
  );
}

function lookup(value: unknown, key: string): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record[key] === 'string') return record[key];

  let current: unknown = record;
  for (const segment of key.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === 'string' ? current : undefined;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null &&
    Object.values(value).every((entry) => typeof entry === 'string');
}
