import type { ReactNode } from 'react';
import { Badge } from './common';
import { usePageText } from '../i18n/pageText';
import type { Fault } from '../schedule';
import type { Temper } from '../types';

/** What the forms that edit a pack are made of. */
export const FIELD = 'w-full rounded border border-[var(--rule)] bg-[var(--input)] px-2 py-1.5';
export const LINK = 'text-[var(--primary)] underline underline-offset-2 hover:text-[var(--accent)]';

export const TRAITS: Readonly<Record<Temper, string>> = {
  aggression: 'Aggression', expansionism: 'Expansionism', piety: 'Piety',
  tradition: 'Tradition', mercantile: 'Mercantile', learning: 'Learning',
};

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[var(--ink-faint)]">{label}</span>
      {children}
    </label>
  );
}

export function Year({ label, value, range, onChange }: {
  label: string; value: number; range: [number, number]; onChange: (year: number) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="number" min={range[0]} max={range[1]} step={1}
        value={Number.isNaN(value) ? '' : value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className={FIELD}
      />
    </Field>
  );
}

export function Faults({ faults }: { faults: readonly Fault[] }) {
  const t = usePageText();
  if (faults.length === 0) return null;
  return (
    <ul role="alert" className="mt-2 space-y-1 text-sm">
      {faults.map(({ text, values }) => (
        <li key={`${text} ${values?.name ?? ''}`} className="flex items-baseline gap-2">
          <Badge tone="accent">{t('To correct')}</Badge>
          <span>{t(text, values && { ...values, name: t(String(values.name ?? '')) })}</span>
        </li>
      ))}
    </ul>
  );
}
