/** How the page of one figure says its values. */
import '../../../../../src/i18n';
import {FIGURES} from '../../../../../src/domain/figures';
import {HOUR_MS} from '../../../../../src/domain/time';
import {useFigureWords} from '../../../../../src/features/time/hooks/useFigureWords';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {renderHookInApp} from '../../../../harness/render';

afterEach(resetLocalizeMock);

it('says money, lengths, clock times past midnight, shares and counts each in their own way', async () => {
  setMockUses24HourClock(true);
  const {result} = await renderHookInApp(() => useFigureWords());
  const {say, sayDay, name} = result.current;
  expect(say('usual', 20)).toContain('20');
  expect(say('phone', 2 * HOUR_MS)).toBe('2 h');
  expect(say('put', 24 * 60 + 40)).toBe('00:40');
  expect(say('habits', 0.756)).toBe('76%');
  expect(sayDay('habits', 2)).toBe('2');
  expect(sayDay('unlocks', 10.44)).toBe('10.4');
  expect(say('emptyDays', 1)).toBe('1 day');
  const names = Object.values(FIGURES).flat().map(name);
  expect(new Set(names).size).toBe(names.length);
});
