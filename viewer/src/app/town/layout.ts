import type { World } from '../store.ts';
import type { EntityId, Settlement } from '../types.ts';
import { factsOf, type TownFacts } from './facts.ts';
import { countryside, type Countryside } from './countryside.ts';
import { buildHouses, homesFor, keepOn, type House } from './houses.ts';
import { between, distance, least, middle, type Point, type Polygon } from './watabou/geometry.ts';
import { plan, type Front, type Plan, type PlanInput } from './watabou/plan.ts';
import { randomFrom } from './watabou/random.ts';

/** Change it when the same facts would give another plan. */
export const rulesVersion = 2;

/** Everything a town ever had, in one drawing. `state.ts` says what stands in a year. */
export interface Layout {
  facts: TownFacts;
  plan: Plan;
  /** In the order they were built. */
  houses: House[];
  /** The buildings of each temple, in the order they were built. */
  temples: Polygon[][];
  castle: Polygon[];
  /** For each ward, how many houses the town has when the ward begins. */
  opens: number[];
  /** Small ways between the houses, and how many houses the town has when each is trodden. */
  lanes: { line: [Point, Point]; from: number }[];
  country: Countryside;
  heart: Point;
  /** From the centre of the drawing to the last houses. */
  radius: number;
  attempts: number;
  /** What had to be left out before a plan could be drawn. */
  without: string[];
}

/** Wards for about half the houses of a town. The others stand along its roads. */
const wardsFor = (homes: number) => Math.max(4, Math.min(76, Math.round(Math.sqrt(homes) * (homes > 1000 ? 0.95 : 0.8))));

/** One number from the world, the town and the attempt. */
export function seedOf(world: number, id: EntityId, attempt: number): number {
  let hash = 2166136261;
  for (const letter of `${world}/${id}/${attempt}`) {
    hash ^= letter.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 1;
}

export function layoutOf(facts: TownFacts): Layout {
  const wards = wardsFor(homesFor(facts.peak));

  const input: PlanInput = {
    seed: 0,
    wards,
    walled: walledWards(facts, wards),
    citadel: facts.citadelYear !== undefined && facts.peak >= 300,
    market: facts.marketYear !== undefined,
    temples: Math.min(facts.temples.length, facts.peak < 1500 ? 1 : 3),
    trade: facts.trade,
    ways: facts.ways.map((way) => way.angle),
    water: facts.water,
  };

  // The whole town first, then with a road that has to go round, then without each thing that is hardest to place.
  const steps: [string | null, Partial<PlanInput>, number][] = [
    [null, {}, 12],
    ['direction', { loose: true }, 12],
    ['road', { roadless: true }, 10],
    ['citadel', { citadel: false }, 10],
    ['river', { water: { sea: input.water.sea } }, 10],
    ['water', { water: {} }, 10],
    ['gates', { ways: [] }, 10],
  ];
  const without: string[] = [];
  let attempts = 0;
  for (const [left, change, tries] of steps) {
    if (left) without.push(left);
    Object.assign(input, change);
    for (let i = 0; i < tries; i++) {
      attempts++;
      try {
        return finish(facts, plan({ ...input, seed: seedOf(facts.seed, facts.id, attempts) }), attempts, without);
      } catch {
        // This seed gave a shape no town can have.
      }
    }
  }
  throw new Error(`No plan for ${facts.id}`);
}

/** The first walls went round the wards that were there. Later ones lie outside. */
function walledWards(facts: TownFacts, wards: number): number | null {
  if (facts.walls.length === 0) return null;
  const raised = facts.walls[0].from;
  let most = 0;
  for (let year = facts.founded; year <= raised; year++) most = Math.max(most, facts.population(year));
  return Math.min(wards, Math.max(4, Math.ceil((most / facts.peak) * wards)));
}

function finish(facts: TownFacts, drawn: Plan, attempts: number, without: string[]): Layout {
  const random = randomFrom(seedOf(facts.seed, facts.id, -1));
  const first = drawn.wards.filter((ward) => ward.turn !== null && ward.kind !== 'Castle').sort((a, b) => a.turn! - b.turn!)[0];
  const heart = facts.marketYear === undefined ? least(first.shape, (v) => Math.hypot(v.x, v.y)) : middle(first.shape);
  const { houses, temples } = buildHouses(facts, drawn, heart, random);

  const opens = drawn.wards.map(() => Infinity);
  const lanes = new Map<Front, { from: number; far: number }>();
  houses.forEach(({ ward, front, shape }, i) => {
    opens[ward] = Math.min(opens[ward], i);
    if (!front || front.main) return;
    const far = distance(middle(shape), nearEnd(front, heart)) + 1.5;
    const lane = lanes.get(front);
    if (lane) lane.far = Math.max(lane.far, far);
    else lanes.set(front, { from: i, far });
  });
  // A lane stops short of the water.
  const wet = new Set([...drawn.rivers.flatMap(({ line }) => line), ...drawn.sea.flat()]);
  const last = Math.max(1, ...drawn.wards.map((ward) => ward.turn ?? 0));
  drawn.wards.forEach((ward, i) => {
    if (opens[i] === Infinity && ward.turn !== null) opens[i] = Math.floor((ward.turn / last) * 0.6 * houses.length);
  });

  const reach = houses.filter((house) => house.front || drawn.wards[house.ward].turn !== null).map((house) => distance(middle(house.shape), point0)).sort((a, b) => a - b);
  const strong = [...(drawn.wall?.shape ?? []), ...(drawn.castle?.shape ?? [])].map((v) => distance(v, point0));
  return {
    facts, plan: drawn, houses, temples, opens, heart, attempts, without,
    castle: drawn.wards.flatMap((ward) => (ward.kind === 'Castle' ? keepOn(ward.block) : [])),
    lanes: [...lanes].map(([front, { from, far }]) => {
      const near = nearEnd(front, heart);
      const end = near === front.from ? front.to : front.from;
      const long = distance(near, end);
      const first = wet.has(near) ? Math.min(1, 4.3 / long) : 0;
      const until = Math.min(far / long, wet.has(end) ? 1 - 4.3 / long : 1);
      return { from, line: [between(near, end, first), between(near, end, Math.max(first, until))] };
    }),
    country: countryside(facts, drawn, houses, heart, random),
    radius: Math.max(14, reach[Math.floor(reach.length * 0.97)] ?? 0, ...strong),
  };
}

const point0: Point = { x: 0, y: 0 };

const nearEnd = ({ from, to }: Front, heart: Point) => (distance(from, heart) <= distance(to, heart) ? from : to);

const kept = new WeakMap<World['export'], Map<EntityId, Layout>>();

/** The plan of a town, computed the first time it is asked for. */
export function townLayout(world: World, town: Settlement): Layout {
  let known = kept.get(world.export);
  if (!known) kept.set(world.export, known = new Map());
  let layout = known.get(town.id);
  if (!layout) known.set(town.id, layout = layoutOf(factsOf(world, town)));
  return layout;
}

/** The plan of a town if it was asked for before. */
export const knownLayout = (world: World, id: EntityId): Layout | undefined => kept.get(world.export)?.get(id);
