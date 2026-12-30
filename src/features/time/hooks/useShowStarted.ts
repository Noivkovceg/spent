import {useEffect, useRef} from 'react';

/**
 * A timer just started or gone on with, from wherever on the page, stands with the others in the card at
 * its top: `show` goes there. `running` is null as long as that is not known.
 */
export const useShowStarted = (running: readonly {id: string}[] | null, show: () => void): void => {
  const known = useRef<ReadonlySet<string> | null>(null);
  const ids = running ? running.map(({id}) => id).join(' ') : null;
  useEffect(() => {
    if (ids === null) {
      return;
    }
    const before = known.current;
    const going = new Set(ids.split(' ').filter(Boolean));
    known.current = going;
    if (before && [...going].some(id => !before.has(id))) {
      show();
    }
  }, [ids, show]);
};
