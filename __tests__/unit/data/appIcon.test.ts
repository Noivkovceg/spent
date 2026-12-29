/** The one way to the app-icon module: it passes the accent's name on, and does nothing where there is none. */
import {setIconAccent} from '../../../src/data/appIcon';

let mockModule: {setAccent: (name: string) => void} | null = null;
jest.mock('../../../src/native/specs/NativeAppIcon', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

it("passes the accent's name on", () => {
  const setAccent = jest.fn<void, [string]>();
  mockModule = {setAccent};
  setIconAccent('blue');
  expect(setAccent.mock.calls).toEqual([['blue']]);
});

it('does nothing where the phone has no such module', () => {
  mockModule = null;
  expect(() => setIconAccent('blue')).not.toThrow();
});
