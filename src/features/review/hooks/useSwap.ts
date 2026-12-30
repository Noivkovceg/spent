import {useMemo, useState} from 'react';
import {
  firstSwap,
  isSameThing,
  paidThing,
  paidThings,
  standInsFor,
  swapOutcome,
  swappable,
  type PaidThing,
  type SwapRows,
} from '../../../domain/swap';

/** More names than this are a list to search, not a choice. */
const MOST_CHOICES = 5;

/**
 * The swap in the monthly review: which thing for which, how many times, and what that comes to. It begins
 * with a pair out of the user's own payments; every part of it can be chosen anew. Null when nothing was
 * paid for often enough to do it less. `startWith` names the thing to begin with.
 */
export const useSwap = (rows: SwapRows, startWith: string | null = null) => {
  const things = useMemo(() => paidThings(rows), [rows]);
  const first = useMemo(() => firstSwap(things, rows.grown), [things, rows]);
  /** What the user chose, by name; null while it is as suggested. */
  const [fromName, setFromName] = useState<string | null>(startWith);
  const [toName, setToName] = useState<string | null>(null);
  /** The other thing is one the user names: '' until typed, null while it is one of those offered. */
  const [typed, setTyped] = useState<string | null>(null);
  const [cost, setCost] = useState('');
  const [chosenTimes, setChosenTimes] = useState<number | null>(null);

  const froms = swappable(things);
  const from = froms.find(thing => thing.name === fromName) ?? first?.from;
  const tos = from ? standInsFor(from, things).slice(0, MOST_CHOICES) : [];
  const offered = typed === null ? tos.find(thing => thing.name === toName) : undefined;
  const suggested = from?.name === first?.from.name ? first?.to : tos.find(to => (to.each ?? 0) < (from?.each ?? 0));
  /** Nothing to suggest, or none of those: then its name is asked for. */
  const isOwn = typed !== null || (!offered && !suggested);
  const name = (typed ?? '').trim();
  const named = useMemo(() => (name === '' ? null : paidThing(name, rows)), [name, rows]);

  if (!from) {
    return null;
  }
  const isCostAsked = isOwn && named !== null && named.each === null;
  const typedCost = cost === '' ? NaN : Number(cost);
  const to: PaidThing | null = isOwn
    ? named && {...named, each: named.each ?? (Number.isFinite(typedCost) ? typedCost : null)}
    : (offered ?? suggested ?? null);
  const isSame = to !== null && isSameThing(from.name, to.name);
  const times = Math.min(from.times, chosenTimes ?? Math.max(1, Math.round(from.times / 2)));
  return {
    /** What there could be less of, the chosen one among them. */
    froms: froms.filter((thing, index) => index < MOST_CHOICES || thing === from),
    from,
    chooseFrom: (chosen: string) => {
      setFromName(chosen);
      setToName(null);
      setTyped(null);
      setCost('');
      setChosenTimes(null);
    },
    /** What could stand in for it. */
    tos,
    to,
    chooseTo: (chosen: string) => {
      setToName(chosen);
      setTyped(null);
    },
    isOwn,
    nameOwn: setTyped,
    typed: typed ?? '',
    isCostAsked,
    cost,
    setCost,
    times,
    setTimes: setChosenTimes,
    /** The two are one thing, or one is part of the other. */
    isSame,
    outcome: to && !isSame ? swapOutcome(from, to, times) : null,
  };
};
