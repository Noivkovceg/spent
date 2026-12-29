/**
 * A moment of confetti (Spent) when everything of a day is done. Anything may ask for it; the one host
 * (ui/molecules/Celebration) draws it over the page.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
/** What was celebrated already: ticking the last thing off a second time is not a second feast. */
const past = new Set<string>();

/** `what` says what is done ("habits 2026-12-29"): each is celebrated once while the app is open. */
export const celebrate = (what: string): void => {
  if (!past.has(what)) {
    past.add(what);
    listeners.forEach(listener => listener());
  }
};

export const onCelebrate = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
