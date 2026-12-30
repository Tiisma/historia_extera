import type { World } from './store.ts';

/** Whether a world has anybody for the page of nomads, hordes and refugees. An empty list is left out of the file. */
export function hasMovers({ export: { features } }: World): boolean {
  return Boolean(features?.hordes?.all?.length || features?.nomads?.camps?.length || features?.refugees?.towns?.length);
}
