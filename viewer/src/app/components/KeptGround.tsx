import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../i18n/LanguageProvider';
import { translateIn } from '../i18n/translations';
import { orogen } from '../orogen.ts';

interface Cellar { LIMIT: number; cellarSize(): Promise<number>; emptyCellar(): Promise<void> }
const cellar = (): Promise<Cellar> => orogen('historia-cellar.js');

/** How often the size is read again while the ground is drawn. */
const LOOK_MS = 5000;

/** How much of the ground the browser keeps, so that a country seen before is there at once, and the way to be rid of it. */
export function KeptGround() {
  const { language } = useLanguage();
  const tr = (key: string, values?: Record<string, number>) => translateIn(language, 'worldMap', key, values);
  const [kept, setKept] = useState<{ size: number; most: number }>();
  const look = useCallback(async () => {
    const { cellarSize, LIMIT } = await cellar();
    return { size: await cellarSize(), most: LIMIT };
  }, []);
  useEffect(() => {
    let wanted = true;
    const read = () => look().then(found => { if (wanted) setKept(found); }, console.error);
    read();
    const timer = setInterval(read, LOOK_MS);
    return () => { wanted = false; clearInterval(timer); };
  }, [look]);
  if (!kept?.size) return null;
  const inMegabytes = (bytes: number) => Math.max(1, Math.round(bytes / 1e6));
  return (
    <p className="mt-2 text-xs text-[var(--ink-soft)] flex items-baseline justify-between gap-2" title={tr('reliefKeptWhy', { most: inMegabytes(kept.most) })}>
      <span>{tr('reliefKept', { size: inMegabytes(kept.size) })}</span>
      <button type="button" className="text-[var(--accent)] underline underline-offset-2"
        onClick={() => { cellar().then(({ emptyCellar }) => emptyCellar()).then(look).then(setKept, console.error); }}>
        {tr('reliefKeptEmpty')}
      </button>
    </p>
  );
}
