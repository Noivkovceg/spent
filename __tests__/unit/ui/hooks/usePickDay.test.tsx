/** The phone's own calendar, to go to any other day: the last one that can be chosen, and Cancel. */
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {usePickDay} from '../../../../src/ui/hooks/usePickDay';
import {formatDate} from '../../../../src/domain/dates';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));
afterEach(() => jest.restoreAllMocks());

const answer = (type: 'set' | 'dismissed', date?: Date) =>
  jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    onChange?.({type, nativeEvent: {timestamp: 0, utcOffset: 0}}, date);
  });

it('opens on the day shown and hands over the one chosen', async () => {
  const picked = jest.fn();
  const {result} = await renderHookInApp(() => usePickDay(picked));
  const open = answer('set', new Date(2026, 9, 12, 15));
  result.current('2026-11-05', '2026-11-06');
  expect(picked).toHaveBeenCalledWith('2026-10-12');
  const {value, maximumDate} = open.mock.calls[0]![0];
  expect([formatDate(value), formatDate(maximumDate!)]).toEqual(['2026-11-05', '2026-11-06']);
});

it('Cancel changes nothing, and a calendar of what is to come has no last day', async () => {
  const picked = jest.fn();
  const {result} = await renderHookInApp(() => usePickDay(picked));
  const open = answer('dismissed');
  result.current('2026-11-05');
  expect(picked).not.toHaveBeenCalled();
  expect(open.mock.calls[0]![0]).not.toHaveProperty('maximumDate');
});
