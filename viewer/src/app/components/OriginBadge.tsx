import { usePageText } from '../i18n/pageText';
import {
  ORIGIN_HINTS, ORIGIN_LABELS, originOfEntity, peopleOf, type Origin,
} from '../origins';
import { href } from '../router';
import type { World } from '../store';
import type { EntityId } from '../types';
import { Badge } from './common';

const TONES = { canon: 'accent', scheduled: 'neutral', generated: 'muted' } as const;

export function OriginBadge({ origin }: { origin: Origin }) {
  const t = usePageText();
  return (
    <span title={t(ORIGIN_HINTS[origin])}>
      <Badge tone={TONES[origin]}>{t(ORIGIN_LABELS[origin])}</Badge>
    </span>
  );
}

/** Says above an entity's page where it comes from. Nothing in a world without an author. */
export function OriginNote({ world, id }: { world: World; id: EntityId }) {
  const t = usePageText();
  const origin = originOfEntity(world, id);
  if (!origin) return null;
  const people = peopleOf(world, id);

  return (
    <p className="mb-4 flex flex-wrap items-baseline gap-2 text-sm text-[var(--ink-faint)]">
      <OriginBadge origin={origin} />
      <span>{t(ORIGIN_HINTS[origin])}</span>
      {people && (
        <a
          href={href(`/authored/${encodeURIComponent(people.id)}`)}
          className="text-[var(--primary)] underline underline-offset-2 hover:text-[var(--accent)]"
        >
          {t('Its written history')}
        </a>
      )}
    </p>
  );
}
