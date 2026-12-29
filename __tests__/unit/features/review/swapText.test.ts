/** How a swap reads: what it keeps, what one of each costs, and the time, in the app's own English. */
import {i18n} from '../../../../src/i18n';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';
import {swapWords} from '../../../../src/features/review/swapText';
import type {Say} from '../../../../src/features/review/findingText';

const say: Say = {
  t: i18n.t,
  amount: value => `TMT ${value}`,
  length: ms => (ms >= HOUR_MS ? `${ms / HOUR_MS} h` : `${ms / MINUTE_MS} min`),
  category: () => '',
};
const taxi = {name: 'Taxi', each: 26.875};
const bus = {name: 'Bus', each: 2.5};
const read = (kept: number, longer: number | null, times = 8) => swapWords(taxi, bus, times, {kept, longer}, say);

it('says what stays, and what one of each costs, in round figures', () => {
  expect(read(138.4, null)).toEqual({
    money: 'You would keep about TMT 138 a month.',
    each: 'Taxi costs TMT 27 on average, Bus TMT 2.5.',
    time: null,
  });
});

it('says it as plainly when the other costs more, or the same', () => {
  expect(read(-40, null).money).toBe('It would cost about TMT 40 more a month.');
  expect(read(0.001, null).money).toBe('It would cost the same.');
});

it('says how much longer or shorter it takes, each time and in all, when that is worth saying', () => {
  expect(read(1, 16 * MINUTE_MS).time).toBe('Bus takes about 15 min longer each time, 2 h in all.');
  expect(read(1, -31 * MINUTE_MS, 2).time).toBe('Bus takes about 30 min less each time, 1 h in all.');
  expect(read(1, 4 * MINUTE_MS).time).toBe('Both take about as long.');
});
