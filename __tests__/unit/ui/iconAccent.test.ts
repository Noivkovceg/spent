/** The app's icon is told the accent colour at the start and at every change, and no longer once stopped. */
import {accentPreference} from '../../../src/ui/accentPreference';
import {startIconAccent} from '../../../src/ui/iconAccent';

const mockSetAccent = jest.fn<void, [string]>();
jest.mock('../../../src/native/specs/NativeAppIcon', () => ({
  __esModule: true,
  default: {setAccent: (name: string) => mockSetAccent(name)},
}));

it('follows the accent from the start until it is stopped', () => {
  accentPreference.set('teal');
  const stop = startIconAccent();
  expect(mockSetAccent.mock.calls).toEqual([['teal']]);

  accentPreference.set('violet');
  expect(mockSetAccent).toHaveBeenLastCalledWith('violet');

  stop();
  accentPreference.set('green');
  expect(mockSetAccent).toHaveBeenCalledTimes(2);
});
