import { hasWalls, type WallSpan } from '../walls.ts';
import { wayState, type TownFacts, type WayState } from './facts.ts';
import { homesFor } from './houses.ts';
import type { Layout } from './layout.ts';
import type { WardKind } from './watabou/plan.ts';

export interface TownState {
  year: number;
  population: number;
  /** Houses with people in them: the first ones of `layout.houses`. */
  homes: number;
  /** The most houses there had ever been. Those beyond `homes` stand empty or are gone. */
  most: number;
  walls: 'none' | 'stand' | 'fallen';
  citadel: boolean;
  market: boolean;
  temples: number;
  ways: WayState[];
  ruins: boolean;
}

export function stateAt(layout: Layout, year: number): TownState {
  const { facts, houses } = layout;
  const ruins = facts.ended !== undefined && year >= facts.ended;
  const lastAlive = ruins ? facts.ended! - 1 : year;

  let most = 0;
  for (let at = facts.founded; at <= lastAlive; at++) most = Math.max(most, homesFor(facts.population(at)));
  const homes = ruins ? 0 : Math.min(houses.length, homesFor(facts.population(year)));

  const raised = facts.walls.length > 0 && facts.walls[0].from <= year;
  return {
    year,
    population: ruins ? 0 : facts.population(year),
    homes,
    most: Math.min(houses.length, Math.max(most, homes)),
    walls: !raised ? 'none' : hasWalls(facts.walls, year) && !ruins ? 'stand' : 'fallen',
    citadel: facts.citadelYear !== undefined && facts.citadelYear <= year,
    market: facts.marketYear !== undefined && facts.marketYear <= year,
    temples: facts.temples.filter((built) => built <= year).length,
    ways: facts.ways.map((way) => wayState(way, year)),
    ruins,
  };
}

/** What a ward was in a year. A town had plain houses there before it took to its trade. */
export function kindAt(layout: Layout, ward: { kind: WardKind; forTrade: boolean }, year: number): WardKind {
  return ward.forTrade && year < layout.facts.tradeYear ? 'Houses' : ward.kind;
}

export type Change =
  | 'Founded' | 'WallsRaised' | 'WallsRebuilt' | 'Sacked' | 'Earthquake' | 'Eruption' | 'WallsLost' | 'Capital' | 'Ended';

/** What a reader would see change in a year. */
export function changesIn(facts: TownFacts, year: number): Change[] {
  const lost: Record<NonNullable<WallSpan['lost']>, Change> = {
    Sacked: 'Sacked', Earthquake: 'Earthquake', Eruption: 'Eruption', Unknown: 'WallsLost',
  };
  const changes: Change[] = [];
  if (facts.founded === year) changes.push('Founded');
  if (facts.capitalYear === year) changes.push('Capital');
  facts.walls.forEach((span, i) => {
    if (span.until === year && span.lost) changes.push(lost[span.lost]);
    if (span.from === year) changes.push(i === 0 ? 'WallsRaised' : 'WallsRebuilt');
  });
  if (facts.ended === year) changes.push('Ended');
  return changes;
}
