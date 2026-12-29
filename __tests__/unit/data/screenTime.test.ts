/** The gateway to the phone's screen time (Spent): its answer checked, named, and nothing where there is none. */
const mockModule = {
  allowed: jest.fn(async () => true),
  openAccess: jest.fn(async () => undefined),
  read: jest.fn(async (_from: number) => ''),
  icons: jest.fn(async (_ids: string) => ''),
};
let mockPresent = true;
jest.mock('../../../src/native/specs/NativeScreenTime', () => ({
  __esModule: true,
  get default() {
    return mockPresent ? mockModule : null;
  },
}));
import {
  appIcons,
  hasScreenTime,
  openScreenTimeAccess,
  readPhoneUse,
  screenTimeAllowed,
} from '../../../src/data/screenTime';

beforeEach(() => {
  mockPresent = true;
  jest.clearAllMocks();
});

it('names each app, also one the phone has no name for', async () => {
  mockModule.read.mockResolvedValueOnce(
    JSON.stringify({
      first: 5,
      apps: [
        {id: 'com.example.chat', name: 'Chat'},
        {id: 'com.example.reader', name: ' '},
        {id: 'com.android.incallui', name: 'InCallUI'},
      ],
      stretches: [
        [0, 10, 20],
        [1, 20, 30],
        [2, 30, 40],
        [9, 40, 50],
      ],
      unlocks: [9],
    }),
  );
  expect(await readPhoneUse(3)).toEqual({
    first: 5,
    unlocks: [9],
    stretches: [
      {app: 'com.example.chat', name: 'Chat', start: 10, end: 20},
      {app: 'com.example.reader', name: 'Reader', start: 20, end: 30},
      {app: 'com.android.incallui', name: 'Phone', start: 30, end: 40},
    ],
  });
  expect(mockModule.read).toHaveBeenCalledWith(3);
});

it('refuses an answer of another shape instead of guessing', async () => {
  mockModule.read.mockResolvedValueOnce('{"first": "soon"}');
  await expect(readPhoneUse(0)).rejects.toThrow();
});

it('asks for each icon once, and remembers an app that has none', async () => {
  mockModule.icons.mockResolvedValueOnce(JSON.stringify({a: 'AAAA'}));
  const icons = await appIcons(['a', 'gone']);
  expect([icons.get('a'), icons.get('gone')]).toEqual(['data:image/png;base64,AAAA', null]);
  await appIcons(['a', 'gone']);
  expect(mockModule.icons).toHaveBeenCalledTimes(1);
  expect(mockModule.icons).toHaveBeenCalledWith('["a","gone"]');
});

it('says yes only when the phone does, and opens its page', async () => {
  expect([hasScreenTime(), await screenTimeAllowed()]).toEqual([true, true]);
  mockModule.allowed.mockResolvedValueOnce(false);
  expect(await screenTimeAllowed()).toBe(false);
  await openScreenTimeAccess();
  expect(mockModule.openAccess).toHaveBeenCalledTimes(1);
});

it('is never allowed on a phone that has no such thing', async () => {
  mockPresent = false;
  expect([hasScreenTime(), await screenTimeAllowed()]).toEqual([false, false]);
  await expect(openScreenTimeAccess()).resolves.toBeUndefined();
});
