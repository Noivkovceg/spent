/**
 * The calendar on the nights the clocks change (Spent, stage 2): the day is 23 or 25 hours tall, its
 * hour labels read as the clock did, a night's sleep is as long as the night was, and the end of a
 * block typed as "7:00" is seven in the morning all the same.
 *
 * A jest process cannot change its own time zone (see zoneMove.test.ts), so the app's own code runs in
 * a child `bun` process with TZ set, and reports its offset so the test fails if the zone did not take.
 */
import {spawnSync} from 'node:child_process';
import {fromRoot} from '../harness/paths';

const src = (file: string) => JSON.stringify(fromRoot('src', ...file.split('/')));

const CHILD = `
const {heightOf, hourMarks, layOutBands, layOutCards, minuteOf, momentAt, topOf} = await import(${src('domain/dayLayout.ts')});
const {placeBlocks} = await import(${src('domain/blocks.ts')});
const {endAfter} = await import(${src('domain/blockTimes.ts')});
const {freeStretches} = await import(${src('domain/freeTime.ts')});
const {daySpan} = await import(${src('domain/time.ts')});
const HOUR = 3600000;
const at = (day, clock) => new Date(day + 'T' + clock + ':00').getTime();
const sleep = {id: 's', userId: 'u', title: 'Sleep', categoryId: null, color: '#335577', days: 127,
  startMinute: 23 * 60, endMinute: 7 * 60, fromDay: '2026-01-01', untilDay: null};
const read = day => {
  const scale = {window: daySpan(day), hour: 1};
  const [night] = placeBlocks([sleep], [], [day]);
  return {
    height: heightOf(scale),
    labels: hourMarks(scale.window).slice(0, 5).map(moment => minuteOf(moment) / 60),
    noon: topOf(at(day, '12:00'), scale),
    tapAtThree: minuteOf(momentAt(3, scale)) / 60,
    oneToFour: layOutCards([{start: at(day, '00:30'), end: at(day, '04:00')}], scale, 0.1)[0].height,
    sleepDrawn: layOutBands([night], scale)[0].height,
    sleepWhole: (night.wholeEnd - night.wholeStart) / HOUR,
    typedEnd: (endAfter(night.wholeStart, 7 * 60) - night.wholeStart) / HOUR,
    freeFrom: minuteOf(freeStretches(day, [], 0, 1)[0].start) / 60,
  };
};
console.log(JSON.stringify({
  offset: new Date(2026, 0, 1).getTimezoneOffset(),
  spring: read('2026-03-08'),
  autumn: read('2026-11-01'),
}));
`;

it('New York, 2026: the short night in March and the long one in November', () => {
  const result = spawnSync('bun', ['-e', CHILD], {env: {...process.env, TZ: 'America/New_York'}, encoding: 'utf8'});
  if (result.status !== 0) {
    throw new Error(`bun failed: ${result.stderr}`);
  }
  expect(JSON.parse(result.stdout.trim().split('\n').pop() ?? '')).toEqual({
    offset: 300, // EST: the zone took
    spring: {
      height: 23,
      labels: [0, 1, 3, 4, 5],
      noon: 11,
      tapAtThree: 4,
      oneToFour: 2.5,
      sleepDrawn: 6,
      sleepWhole: 7,
      typedEnd: 7,
      freeFrom: 7,
    },
    autumn: {
      height: 25,
      labels: [0, 1, 1, 2, 3],
      noon: 13,
      tapAtThree: 2,
      oneToFour: 4.5,
      sleepDrawn: 8,
      sleepWhole: 9,
      typedEnd: 9,
      freeFrom: 7,
    },
  });
});
