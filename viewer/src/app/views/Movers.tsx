import type { ReactNode } from 'react';
import { type Column, DataTable, EntityLink, type Facet, Field, LINK, PageTitle, Panel, Stat, yearRange } from '../components/common';
import { EntityColumns } from '../components/EntityColumns';
import { EventList } from '../components/EventList';
import { HordeLink } from '../components/Hordes';
import { CampLink, TownNomads } from '../components/Nomads';
import { FlightLink, TownRefugees } from '../components/Refugees';
import { hordeOfEvent, type Horde } from '../features/hordes.ts';
import { roundsOf, type CampKind, type HerdingCamp } from '../features/nomads.ts';
import type { Exodus, FlightReason } from '../features/refugees.ts';
import { useLanguage } from '../i18n/LanguageProvider';
import { numberLocale, translateIn } from '../i18n/translations.ts';
import { hasMovers } from '../movers.ts';
import { FLIGHT_LABELS } from '../refugees.ts';
import { href, yearHref } from '../router';
import { settlementOf, type World } from '../store';

const hordesIn = (world: World): Horde[] => world.export.features?.hordes?.all ?? [];
const campsIn = (world: World): HerdingCamp[] => world.export.features?.nomads?.camps ?? [];
const flightsIn = (world: World): Exodus[] => world.export.features?.refugees?.towns ?? [];

function useWords() {
  const { language } = useLanguage();
  return {
    tr: (key: string, data?: Record<string, string | number>) => translateIn(language, 'movers', key, data),
    of: (namespace: string, key: string, data?: Record<string, string | number>) => translateIn(language, namespace, key, data),
    num: (value: number) => value.toLocaleString(numberLocale(language)),
  };
}

const chiefsOf = (horde: Horde): string => horde.chiefs.map(({ name }) => name).join(', ');
const deadOf = (horde: Horde): number => (horde.strikes ?? []).reduce((sum, one) => sum + (one.dead ?? 0), 0);
const faint = 'text-[var(--ink-faint)]';

/** Everybody who lives away from the towns, or had to leave one. */
export function MoversPage({ world }: { world: World }) {
  const { tr } = useWords();
  const hordes = hordesIn(world), camps = campsIn(world), flights = flightsIn(world);
  const known = hasMovers(world);
  return (
    <div className="space-y-5">
      <PageTitle eyebrow={tr('title')} title={tr('title')} meta={<span className="text-[var(--ink-soft)]">{tr(known ? 'intro' : 'without')}</span>} />
      {hordes.length > 0 && <Panel title={`${tr('hordes')} (${hordes.length})`}><HordeTable world={world} hordes={hordes} /></Panel>}
      {camps.length > 0 && <Panel title={`${tr('camps')} (${camps.length})`}><CampTable world={world} camps={camps} /></Panel>}
      {flights.length > 0 && <Panel title={`${tr('flights')} (${flights.length})`}><FlightTable world={world} flights={flights} /></Panel>}
    </div>
  );
}

function HordeTable({ world, hordes }: { world: World; hordes: Horde[] }) {
  const { tr, of, num } = useWords();
  const columns: Column<Horde>[] = [
    { key: 'name', header: tr('chief'), cell: (one) => <HordeLink world={world} index={hordesIn(world).indexOf(one)} />, sort: chiefsOf },
    { key: 'years', header: tr('years'), cell: (one) => yearRange(one.fromYear, one.toYear), sort: (one) => one.fromYear },
    { key: 'home', header: tr('gathered'), cell: (one) => <CampLink world={world} id={one.homeId} />, sort: (one) => world.nameOf(one.homeId) },
    { key: 'members', header: tr('communities'), cell: (one) => one.memberIds.length, sort: (one) => one.memberIds.length, align: 'right' },
    { key: 'strikes', header: tr('strikes'), cell: (one) => one.strikes?.length ?? 0, sort: (one) => one.strikes?.length ?? 0, align: 'right' },
    { key: 'dead', header: tr('dead'), cell: (one) => num(deadOf(one)), sort: deadOf, align: 'right' },
    { key: 'end', header: tr('end'), cell: (one) => (one.end ? of('hordes', `end.${one.end}`) : tr('rides')), sort: (one) => one.end ?? '' },
  ];
  return <DataTable rows={hordes} columns={columns} searchText={(one) => `${chiefsOf(one)} ${world.nameOf(one.homeId)}`} initialSort={{ key: 'years' }} />;
}

/** What became of a community by the last year. */
function stateOf(world: World, camp: HerdingCamp): { key: 'moving' | 'settledIn' | 'goneIn'; year: number } {
  const gone = settlementOf(world, camp.townId)?.abandonedYear;
  if (camp.settledYear !== undefined) return { key: 'settledIn', year: camp.settledYear };
  return gone !== undefined ? { key: 'goneIn', year: gone } : { key: 'moving', year: world.export.meta.endYear };
}

function CampTable({ world, camps }: { world: World; camps: HerdingCamp[] }) {
  const { tr, of } = useWords();
  const kind = (camp: HerdingCamp) => of('nomads', `kind.${camp.kind ?? 'Steppe'}`);
  const beasts = (camp: HerdingCamp) => (camp.beast ? of('herds', `beast.${camp.beast}`) : of('nomads', 'game'));
  const state = (camp: HerdingCamp) => { const { key, year } = stateOf(world, camp); return tr(key, { year }); };
  const realm = (camp: HerdingCamp) => settlementOf(world, camp.townId)?.civilizationId;
  const columns: Column<HerdingCamp>[] = [
    { key: 'name', header: tr('community'), cell: (one) => <CampLink world={world} id={one.townId} />, sort: (one) => world.nameOf(one.townId) },
    { key: 'kind', header: tr('way'), cell: kind, sort: kind },
    { key: 'beasts', header: tr('beasts'), cell: beasts, sort: beasts },
    { key: 'realm', header: tr('realm'), cell: (one) => <EntityLink world={world} id={realm(one)} />, sort: (one) => world.nameOf(realm(one) ?? '') },
    { key: 'years', header: tr('years'), cell: (one) => yearRange(one.fromYear, one.settledYear ?? settlementOf(world, one.townId)?.abandonedYear), sort: (one) => one.fromYear },
    { key: 'state', header: tr('state'), cell: state, sort: (one) => stateOf(world, one).key },
  ];
  const facets: Facet<HerdingCamp>[] = [
    {
      key: 'kind', label: tr('way'),
      options: (['Steppe', 'Desert', 'Reindeer', 'Coast'] as CampKind[]).map((one) => ({
        value: one, label: of('nomads', `kind.${one}`), match: (camp) => (camp.kind ?? 'Steppe') === one,
      })),
    },
    {
      key: 'state', label: tr('state'),
      options: [
        { value: 'moving', label: tr('stillMoving'), match: (camp) => stateOf(world, camp).key === 'moving' },
        { value: 'settled', label: tr('settledDown'), match: (camp) => camp.settledYear !== undefined },
      ],
    },
  ];
  return <DataTable rows={camps} columns={columns} facets={facets} searchText={(one) => `${world.nameOf(one.townId)} ${kind(one)}`} initialSort={{ key: 'years' }} />;
}

function FlightTable({ world, flights }: { world: World; flights: Exodus[] }) {
  const { tr, of, num } = useWords();
  const why = (one: Exodus) => of('common', FLIGHT_LABELS[one.reason]);
  const columns: Column<Exodus>[] = [
    { key: 'name', header: tr('town'), cell: (one) => <FlightLink world={world} id={one.townId} />, sort: (one) => world.nameOf(one.townId) },
    { key: 'year', header: tr('year'), cell: (one) => one.year, sort: (one) => one.year, align: 'right' },
    { key: 'realm', header: tr('realm'), cell: (one) => <EntityLink world={world} id={one.realmId} />, sort: (one) => world.nameOf(one.realmId) },
    { key: 'why', header: tr('reason'), cell: why, sort: why },
    { key: 'people', header: tr('count'), cell: (one) => num(one.people), sort: (one) => one.people, align: 'right' },
    { key: 'crossed', header: tr('crossed'), cell: (one) => num(one.crossed), sort: (one) => one.crossed, align: 'right' },
    { key: 'wild', header: tr('inWild'), cell: (one) => num(one.wild), sort: (one) => one.wild, align: 'right' },
  ];
  const facets: Facet<Exodus>[] = [{
    key: 'why', label: tr('reason'),
    options: (Object.keys(FLIGHT_LABELS) as FlightReason[]).map((one) => ({
      value: one, label: of('common', FLIGHT_LABELS[one]), match: (flight) => flight.reason === one,
    })),
  }];
  return <DataTable rows={flights} columns={columns} facets={facets} searchText={(one) => `${world.nameOf(one.townId)} ${world.nameOf(one.realmId)}`} initialSort={{ key: 'year' }} pageSize={30} />;
}

/** The page behind `nomads/…`, or undefined when there is nobody by that name. */
export function moversPageFor(world: World, target: string): ReactNode {
  const horde = /^horde\/(\d+)$/.exec(target);
  if (horde) return hordesIn(world)[Number(horde[1])] && <HordePage key={target} world={world} index={Number(horde[1])} />;
  if (target.startsWith('from/')) {
    const flight = flightsIn(world).find(({ townId }) => townId === target.slice('from/'.length));
    return flight && <FlightPage key={target} world={world} flight={flight} />;
  }
  const camp = campsIn(world).find(({ townId }) => townId === target);
  return camp && <CampPage key={target} world={world} camp={camp} />;
}

function MapLink({ year, place }: { year: number; place: string }) {
  const { tr } = useWords();
  return <a href={yearHref('map', year, undefined, place)} className={LINK}>{tr('onMap', { year })}</a>;
}

function Chronicle({ world, events }: { world: World; events: World['export']['events'] }) {
  const { tr } = useWords();
  return <Panel title={tr('chronicle')}><EventList world={world} events={events} showFilters={false} timeline /></Panel>;
}

function HordePage({ world, index }: { world: World; index: number }) {
  const { tr, of, num } = useWords();
  const all = hordesIn(world), horde = all[index];
  const strikes = horde.strikes ?? [], tributes = horde.tributes ?? [];
  const named = world.eventsFor(horde.homeId).filter((event) => hordeOfEvent(all, event) === index);
  const led = (from: number, to = Infinity) => strikes.filter(({ year }) => year >= from && year < to).length;
  const did = (count: number) => tr(count === 0 ? 'chiefDidNone' : count === 1 ? 'chiefDidOne' : 'chiefDid', { strikes: count });

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow={tr('horde')}
        title={of('hordes', 'of', { chief: horde.chiefs[0].name })}
        meta={<>
          <span>{yearRange(horde.fromYear, horde.toYear)}</span>
          <span className={faint}>{horde.end ? of('hordes', `end.${horde.end}`) : tr('rides')}</span>
          <MapLink year={strikes[0]?.year ?? horde.fromYear} place={horde.homeId} />
        </>}
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={tr('communities')} value={horde.memberIds.length} />
        <Stat label={tr('strikes')} value={strikes.length} />
        <Stat label={tr('dead')} value={num(deadOf(horde))} />
        <Stat label={tr('tributes')} value={new Set(tributes.map(({ realmId }) => realmId)).size} />
      </div>
      <EntityColumns aside={<Chronicle world={world} events={named} />}>
        <Panel title={tr('chiefs')}>
          <dl>
            {horde.chiefs.map((chief, i) => (
              <Field key={chief.fromYear} label={chief.name}>
                {yearRange(chief.fromYear, chief.toYear)}
                <span className={faint}> · {did(led(chief.fromYear, horde.chiefs[i + 1]?.fromYear))}</span>
              </Field>
            ))}
          </dl>
        </Panel>
        <Panel title={tr('members')}>
          <ul className="space-y-1 text-sm">
            {horde.memberIds.map((id) => {
              const camp = campsIn(world).find(({ townId }) => townId === id);
              return (
                <li key={id}>
                  {camp ? <CampLink world={world} id={id} /> : <EntityLink world={world} id={id} />}
                  <span className={faint}>
                    {camp && ` · ${of('nomads', `kind.${camp.kind ?? 'Steppe'}`)}`}
                    {id === horde.homeId && ` · ${tr('homeOfChief')}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title={tr('victims')}>
          {strikes.length === 0 ? <p className={`text-sm ${faint}`}>{tr('never')}</p> : (
            <ul className="space-y-1 text-sm">
              {strikes.map((one) => (
                <li key={`${one.year}-${one.townId}`}>
                  <a href={yearHref('map', one.year, undefined, one.townId)} className={LINK}>{one.year}</a> · <EntityLink world={world} id={one.townId} />
                  {' · '}{of('hordes', one.won ? 'plundered' : 'beatenOff')}
                  {one.dead ? ` · ${of('hordes', 'dead', { count: num(one.dead) })}` : ''}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={tr('payers')}>
          {tributes.length === 0 ? <p className={`text-sm ${faint}`}>{tr('nobodyPaid')}</p> : (
            <ul className="space-y-1 text-sm">
              {tributes.map((one) => (
                <li key={`${one.realmId}-${one.fromYear}`}><EntityLink world={world} id={one.realmId} /> · {yearRange(one.fromYear, one.toYear)}</li>
              ))}
            </ul>
          )}
        </Panel>
      </EntityColumns>
    </div>
  );
}

function CampPage({ world, camp }: { world: World; camp: HerdingCamp }) {
  const { tr, of, num } = useWords();
  const town = settlementOf(world, camp.townId)!;
  const state = stateOf(world, camp);
  const rode = hordesIn(world).flatMap((horde, index) => (horde.memberIds.includes(camp.townId) ? [{ horde, index }] : []));
  const events = world.eventsFor(town.id).filter(({ kind }) => /^(Herders|Herds|Horde|Pasture)/.test(kind));

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow={tr('campEyebrow')}
        title={tr('people', { town: town.name })}
        meta={<>
          <span>{of('nomads', `kind.${camp.kind ?? 'Steppe'}`)}</span>
          <span className={faint}>{tr(state.key, { year: state.year })}</span>
          <MapLink year={state.key === 'moving' ? state.year : Math.max(camp.fromYear, state.year - 1)} place={town.id} />
          <a href={href(`/${town.id}`)} className={LINK}>{tr('homePage')}</a>
        </>}
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={tr('population')} value={num(town.abandonedYear === undefined ? town.population : 0)} />
        <Stat label={tr('most')} value={num(town.peakPopulation)} />
        <Stat label={tr('realm')} value={<EntityLink world={world} id={town.civilizationId} />} />
        <Stat label={tr('hordes')} value={rode.length} />
      </div>
      <EntityColumns aside={<Chronicle world={world} events={events} />}>
        <TownNomads world={world} settlement={town} own />
        {rode.length > 0 && (
          <Panel title={tr('rodeWith')}>
            <ul className="space-y-1 text-sm">
              {rode.map(({ horde, index }) => (
                <li key={index}><HordeLink world={world} index={index} /><span className={faint}> · {yearRange(horde.fromYear, horde.toYear)}</span></li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title={tr('rounds')}>
          <ol className="max-h-96 space-y-1 overflow-y-auto text-sm">
            {roundsOf(camp, town.abandonedYear).map(({ fromYear, toYear, round }) => (
              <li key={fromYear}>
                <span className={`tabular-nums ${faint}`}>{yearRange(fromYear, toYear)}</span>{' · '}
                {round.map((id, i) => <span key={i}>{i > 0 && ' → '}<EntityLink world={world} id={id} /></span>)}
              </li>
            ))}
          </ol>
          <p className={`mt-3 text-xs ${faint}`}>{tr('roundsNote')}</p>
        </Panel>
      </EntityColumns>
    </div>
  );
}

function FlightPage({ world, flight }: { world: World; flight: Exodus }) {
  const { tr, of, num } = useWords();
  const events = world.eventsFor(flight.townId).filter(({ year }) => year === flight.year);
  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow={tr('flightEyebrow')}
        title={tr('flightTitle', { town: world.nameOf(flight.townId) })}
        meta={<>
          <span>{flight.year}</span>
          <span className={faint}>{of('common', FLIGHT_LABELS[flight.reason])}</span>
          <MapLink year={flight.year} place={flight.townId} />
          <a href={href(`/${flight.townId}`)} className={LINK}>{tr('townPage')}</a>
        </>}
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Stat label={tr('left')} value={num(flight.people)} />
        <Stat label={tr('stayed')} value={num(flight.stayed)} />
        <Stat label={tr('crossed')} value={num(flight.crossed)} />
        <Stat label={tr('inWild')} value={num(flight.wild)} />
        <Stat label={tr('died')} value={num(flight.died)} />
      </div>
      <EntityColumns aside={<Chronicle world={world} events={events} />}>
        <TownRefugees world={world} town={flight.townId} own />
      </EntityColumns>
    </div>
  );
}
