/** The one door to the stats widgets' native module: the snapshot passes through, and none is needed where there is no module. */
import * as gateway from '../../../src/data/statsWidget';

let mockModule: object | null = null;
jest.mock('../../../src/native/specs/NativeStatsWidget', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

it('passes the snapshot through', () => {
  const module = {writeSnapshot: jest.fn()};
  mockModule = module;
  expect(gateway.hasStatsWidget()).toBe(true);
  gateway.writeStatsSnapshot('{}');
  expect(module.writeSnapshot).toHaveBeenCalledWith('{}');
});

it('is quiet without one', () => {
  mockModule = null;
  expect(gateway.hasStatsWidget()).toBe(false);
  expect(() => gateway.writeStatsSnapshot('{}')).not.toThrow();
});
