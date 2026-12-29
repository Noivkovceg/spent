import {useEffect, useRef} from 'react';
import {celebrate} from '../celebrate';

/** Celebrates when the last of `left` is done: not when a list opens with nothing left, nor when the last is deleted. */
export const useCelebrateAllDone = (what: string, left: number, done: number): void => {
  const before = useRef({what, left, done});
  useEffect(() => {
    const was = before.current;
    before.current = {what, left, done};
    if (was.what === what && was.left > 0 && left === 0 && done > was.done) {
      celebrate(what);
    }
  }, [done, left, what]);
};
