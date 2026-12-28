/** The one door to the habits widget's native module: the calls pass through, and none is needed where there is no module. */
import * as gateway from '../../../src/data/habitWidget';

let mockModule: object | null = null;
jest.mock('../../../src/native/specs/NativeHabitWidget', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

it('passes the snapshot and the presses through', () => {
  const module = {writeSnapshot: jest.fn(), readActions: jest.fn(() => '[1]'), removeActions: jest.fn()};
  mockModule = module;
  expect(gateway.hasHabitWidget()).toBe(true);
  gateway.writeHabitSnapshot('{}');
  gateway.removeHabitActions(['a']);
  expect(gateway.readHabitActions()).toBe('[1]');
  expect(module.writeSnapshot).toHaveBeenCalledWith('{}');
  expect(module.removeActions).toHaveBeenCalledWith(['a']);
});

it('is quiet without one', () => {
  mockModule = null;
  expect(gateway.hasHabitWidget()).toBe(false);
  gateway.writeHabitSnapshot('{}');
  gateway.removeHabitActions(['a']);
  expect(gateway.readHabitActions()).toBe('[]');
});
