import {useCallback} from 'react';
import {hasScreenTime} from '../../data/screenTime';
import {appUseShownPreference} from '../../platform/appUsePreference';
import {navigate} from '../../platform/navigationUtils';
import {usePreference} from './usePreference';
import {useScreenAccess} from './useScreenAccess';

/**
 * The apps in use beside the day and the figures: whether they are shown, and the one press that shows or
 * hides them. Until the phone may be asked, the press opens the page that says how to allow it.
 */
export const useAppUse = (): {possible: boolean; shown: boolean; toggle: () => void} => {
  const wanted = usePreference(appUseShownPreference);
  const {allowed} = useScreenAccess();
  const shown = wanted && allowed === true;
  const toggle = useCallback(() => {
    if (allowed) {
      appUseShownPreference.set(!wanted);
      return;
    }
    appUseShownPreference.set(true);
    navigate('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});
  }, [allowed, wanted]);
  return {possible: hasScreenTime(), shown, toggle};
};
