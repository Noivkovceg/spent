/**
 * Spent as it ships: every extra is on for everyone, with nothing bought and no shop to ask. The other
 * suites run with the switch off (jest.setup.js), to keep proving the gate zero's code passes through.
 */
import {EXTRAS_FOR_EVERYONE} from '../../../src/pro/everyone';
import {hasExtras, isPro} from '../../../src/pro/entitlement';
import {getEntitlement} from '../../../src/pro/entitlementStore';
import {getAppliedPro, setProScreenOpen} from '../../../src/pro/proGate';

jest.unmock('../../../src/pro/everyone');

it('is on, with nothing bought', () => {
  expect(EXTRAS_FOR_EVERYONE).toBe(true);
  expect(isPro(getEntitlement().state)).toBe(false);
  expect(getAppliedPro()).toBe(true);
});

it('stays on whatever a purchase record says, and when an extra screen is left', () => {
  for (const state of ['none', 'pending', 'onHold', 'expired', 'revoked', 'subscribed'] as const) {
    expect(hasExtras(state)).toBe(true);
  }
  setProScreenOpen(true);
  setProScreenOpen(false);
  expect(getAppliedPro()).toBe(true);
});
