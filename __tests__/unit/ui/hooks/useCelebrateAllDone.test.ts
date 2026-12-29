/** When a day's list is celebrated (Spent): the moment its last thing is done, and at no other. */
import {renderHook} from '@testing-library/react-native';
import {celebrate} from '../../../../src/ui/celebrate';
import {useCelebrateAllDone} from '../../../../src/ui/hooks/useCelebrateAllDone';

jest.mock('../../../../src/ui/celebrate', () => ({celebrate: jest.fn()}));
beforeEach(() => jest.mocked(celebrate).mockClear());

/** Shows the list as it is at each step, and says how often it was celebrated. */
const after = async (...steps: Array<[what: string, left: number, done: number]>): Promise<number> => {
  const [first = ['', 0, 0], ...rest] = steps;
  const {rerender} = await renderHook(({step}: {step: [string, number, number]}) => useCelebrateAllDone(...step), {
    initialProps: {step: first},
  });
  for (const step of rest) {
    await rerender({step});
  }
  return jest.mocked(celebrate).mock.calls.length;
};

it('is when the last one is ticked', async () => {
  expect(await after(['d1', 0, 0], ['d1', 2, 1], ['d1', 1, 2], ['d1', 0, 3])).toBe(1);
  expect(celebrate).toHaveBeenCalledWith('d1');
});

it.each([
  [
    'it opens with everything done',
    [
      ['d1', 0, 0],
      ['d1', 0, 3],
    ],
  ],
  [
    'the last one left is deleted',
    [
      ['d1', 1, 2],
      ['d1', 0, 2],
    ],
  ],
  [
    'another day is shown, on which all is done',
    [
      ['d1', 1, 2],
      ['d2', 0, 5],
    ],
  ],
  [
    'one is taken back',
    [
      ['d1', 0, 3],
      ['d1', 1, 2],
    ],
  ],
] as Array<[string, Array<[string, number, number]>]>)('is not when %s', async (_name, steps) => {
  expect(await after(...steps)).toBe(0);
});
