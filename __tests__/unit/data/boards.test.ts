/** The one door to the native module of the widgets about plans and the budget: the calls pass through, and none is needed where there is no module. */
import * as gateway from '../../../src/data/boards';

let mockModule: object | null = null;
jest.mock('../../../src/native/specs/NativeBoards', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

it('passes the snapshots and the ticks through', () => {
  const module = {write: jest.fn(), readTicks: jest.fn(() => '[1]'), removeTicks: jest.fn()};
  mockModule = module;
  expect(gateway.hasBoards()).toBe(true);
  gateway.writeBoard('budget', '{}');
  gateway.removeTaskTicks(['a']);
  expect(gateway.readTaskTicks()).toBe('[1]');
  expect(module.write).toHaveBeenCalledWith('budget', '{}');
  expect(module.removeTicks).toHaveBeenCalledWith(['a']);
});

it('is quiet without one', () => {
  mockModule = null;
  expect(gateway.hasBoards()).toBe(false);
  gateway.writeBoard('plan', '{}');
  gateway.removeTaskTicks(['a']);
  expect(gateway.readTaskTicks()).toBe('[]');
});
