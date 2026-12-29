import {useEffect, useState} from 'react';
import {appIcons} from '../../../data/screenTime';
import {appendErrorLog} from '../../../platform/errorLog';

const NONE: ReadonlyMap<string, string | null> = new Map();

/** The icons of these apps as they are read, by app; an app without one keeps its place empty. */
export const useAppIcons = (apps: readonly string[]): ReadonlyMap<string, string | null> => {
  const [icons, setIcons] = useState(NONE);
  // The list is made anew on every reading; its words say whether it is another one.
  const wanted = apps.join('\n');
  useEffect(() => {
    if (wanted === '') {
      return;
    }
    let gone = false;
    appIcons(wanted.split('\n'))
      .then(found => {
        if (!gone) {
          setIcons(found);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      gone = true;
    };
  }, [wanted]);
  return icons;
};
