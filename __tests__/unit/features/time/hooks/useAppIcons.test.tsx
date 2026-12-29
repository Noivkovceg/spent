/** The apps' icons on the Phone page: asked for once a list, and a failure leaves the places empty. */
import {act} from '@testing-library/react-native';
import * as phone from '../../../../../src/data/screenTime';
import {useAppIcons} from '../../../../../src/features/time/hooks/useAppIcons';
import * as errorLog from '../../../../../src/platform/errorLog';
import {renderHookInApp} from '../../../../harness/render';

afterEach(() => jest.restoreAllMocks());

it('asks again only for another list, however often it is made anew', async () => {
  const read = jest
    .spyOn(phone, 'appIcons')
    .mockImplementation(async apps => new Map(apps.map(app => [app, `${app}.png`])));
  let apps: string[] = ['a', 'b'];
  const {result, rerender} = await renderHookInApp(() => useAppIcons(apps));
  await act(async () => undefined);
  expect(result.current.get('b')).toBe('b.png');
  apps = ['a', 'b'];
  await rerender(undefined);
  expect(read).toHaveBeenCalledTimes(1);
  apps = ['c'];
  await rerender(undefined);
  await act(async () => undefined);
  expect(read).toHaveBeenLastCalledWith(['c']);
  expect(result.current.get('c')).toBe('c.png');
});

it('asks for nothing when there is no app, and says a failure in the log only', async () => {
  const read = jest.spyOn(phone, 'appIcons').mockRejectedValue(new Error('failed'));
  const logged = jest.spyOn(errorLog, 'appendErrorLog').mockImplementation(() => undefined);
  let apps: string[] = [];
  const {result, rerender} = await renderHookInApp(() => useAppIcons(apps));
  expect(read).not.toHaveBeenCalled();
  apps = ['a'];
  await rerender(undefined);
  await act(async () => undefined);
  expect(result.current.size).toBe(0);
  expect(logged).toHaveBeenCalledWith(expect.any(Error), false);
});
