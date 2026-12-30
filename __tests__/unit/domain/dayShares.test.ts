/** A day's time by category, for the bar it is on the month's page (Spent). */
import {dayShares} from '../../../src/domain/dayShares';

it('adds up each category inside the day, the longest first; none is one of them', () => {
  const window = {start: 0, end: 100};
  expect(
    dayShares(
      [
        {start: -50, end: 10, categoryId: 'work'},
        {start: 10, end: 30, categoryId: null},
        {start: 40, end: 45, categoryId: 'work'},
        {start: 100, end: 120, categoryId: 'fun'},
      ],
      window,
    ),
  ).toEqual([
    {key: '', ms: 20},
    {key: 'work', ms: 15},
  ]);
});
