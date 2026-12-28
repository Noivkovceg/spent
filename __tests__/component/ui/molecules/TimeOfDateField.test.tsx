/** The time of a payment beside its day: only the time changes, and the same time again changes nothing. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {TimeOfDateField} from '../../../../src/ui/molecules/TimeOfDateField';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';
import {renderInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

const onChange = jest.fn();
let open: jest.SpiedFunction<typeof DateTimePickerAndroid.open>;
beforeEach(() => {
  onChange.mockClear();
  setMockUses24HourClock(true);
  open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
});

/** Opens the clock and answers it. */
const pick = async (type: 'set' | 'dismissed', clock: string) => {
  await fireEvent.press(screen.getByRole('button'));
  const at = new Date(`2026-12-24T${clock}:00`);
  open.mock.calls.at(-1)?.[0].onChange?.({type, nativeEvent: {timestamp: at.getTime(), utcOffset: 0}}, at);
};

it('changes the time and keeps the day', async () => {
  await renderInApp(<TimeOfDateField label="Time" value="2026-11-04T18:20:31" onChange={onChange} />);
  expect(screen.getByText('18:20')).toBeTruthy();
  await pick('set', '08:40');
  expect(onChange).toHaveBeenCalledWith('2026-11-04T08:40:00');
});

it('the same time, or a clock put away, changes nothing', async () => {
  await renderInApp(<TimeOfDateField label="Time" value="2026-11-04T18:20:31" onChange={onChange} />);
  await pick('set', '18:20');
  await pick('dismissed', '08:40');
  expect(onChange).not.toHaveBeenCalled();
});

it('a record that says the day alone shows no time, and can be given one', async () => {
  await renderInApp(<TimeOfDateField label="Time" value="2026-11-04" onChange={onChange} />);
  expect(screen.getByText('–')).toBeTruthy();
  await pick('set', '12:00');
  expect(onChange).toHaveBeenCalledWith('2026-11-04T12:00:00');
});
