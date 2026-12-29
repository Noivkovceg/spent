import {useState} from 'react';

/** How many times `on` has turned true since this was first drawn: something that was on already is no news. */
export const useTurnedOn = (on: boolean): number => {
  const [times, setTimes] = useState(0);
  const [before, setBefore] = useState(on);
  if (before !== on) {
    setBefore(on);
    if (on) {
      setTimes(times + 1);
    }
  }
  return times;
};
