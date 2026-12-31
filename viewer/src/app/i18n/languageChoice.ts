import { isLanguage, loadLanguage, type Language } from './translations.ts';

const STORAGE_KEY = 'historia-extera.language';

/** The language the page is in, and the one that was wanted if its catalog did not come. */
export interface Reading {
  language: Language;
  failed?: Language;
}

function savedLanguage(): Language {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Reading remains available when browser storage is blocked.
  }
  return 'en';
}

function saveLanguage(language: Language) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, language);
  } catch {
    // The choice still applies for this session.
  }
}

/**
 * Follows what the reader wants to read in, and calls `show` with what the page can be in.
 *
 * Only a choice is saved. A catalog that does not come leaves the page in the language it had, or
 * in English, and the choice as it was: it is tried again on the next visit.
 */
export function languageChoice(show: (reading: Reading) => void, load = loadLanguage) {
  let wanted = savedLanguage();
  // Undefined until the catalog of the first language has come.
  let shown: Language | undefined = wanted === 'en' ? wanted : undefined;

  async function read(next: Language) {
    wanted = next;
    let failed: Language | undefined;
    try {
      await load(next);
    } catch (cause) {
      console.error(cause);
      failed = next;
    }
    // Somebody who changed their mind meanwhile wants the later one.
    if (wanted !== next) return;
    shown = failed ? shown ?? 'en' : next;
    show({ language: shown, failed });
  }

  return {
    first: shown,
    open: () => read(wanted),
    choose: (next: Language) => {
      saveLanguage(next);
      return read(next);
    },
  };
}
