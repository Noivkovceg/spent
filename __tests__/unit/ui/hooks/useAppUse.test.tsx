/** One press shows or hides the apps; until the phone may be asked, it leads to where that is explained. */
import {act} from '@testing-library/react-native';
import * as phone from '../../../../src/data/screenTime';
import {appUseShownPreference} from '../../../../src/platform/appUsePreference';
import {navigate} from '../../../../src/platform/navigationUtils';
import {useAppUse} from '../../../../src/ui/hooks/useAppUse';
import {renderHookInApp} from '../../../harness/render';

jest.mock('../../../../src/platform/navigationUtils', () => ({navigate: jest.fn()}));

afterEach(() => jest.restoreAllMocks());

const show = async () => {
  const {result} = await renderHookInApp(() => useAppUse());
  await act(async () => undefined);
  return result;
};

it('switches them off and on again', async () => {
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(true);
  appUseShownPreference.set(true);
  const result = await show();
  expect(result.current.shown).toBe(true);
  await act(async () => result.current.toggle());
  expect([result.current.shown, appUseShownPreference.get()]).toEqual([false, false]);
  await act(async () => result.current.toggle());
  expect(result.current.shown).toBe(true);
});

it('opens the page about it while the phone may not be asked', async () => {
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  const result = await show();
  expect(result.current.shown).toBe(false);
  await act(async () => result.current.toggle());
  expect(navigate).toHaveBeenCalledWith('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});
});
