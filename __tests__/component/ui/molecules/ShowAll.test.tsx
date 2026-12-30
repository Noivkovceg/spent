/** The way to see the rest of a list that shows its first few. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {ShowAll} from '../../../../src/ui/molecules/ShowAll';
import {setMockTranslations} from '../../../harness/mocks/reactI18next';
import {renderInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));
beforeEach(() =>
  setMockTranslations({'timeReport.showAll': 'Show all {{total}}', 'timeReport.showFewer': 'Show fewer'}),
);
afterEach(() => setMockTranslations({}));

it('a list with more than it shows says how many there are; one that shows them all says nothing', async () => {
  const onToggle = jest.fn();
  const {rerender} = await renderInApp(<ShowAll total={5} few={5} all={false} onToggle={onToggle} />);
  expect(screen.queryByTestId('show-all')).toBeNull();
  await rerender(<ShowAll total={9} few={5} all={false} onToggle={onToggle} />);
  await fireEvent.press(screen.getByRole('button', {name: 'Show all 9'}));
  expect(onToggle).toHaveBeenCalledTimes(1);
  await rerender(<ShowAll total={9} few={5} all onToggle={onToggle} />);
  expect(screen.getByRole('button', {name: 'Show fewer'})).toBeTruthy();
});
