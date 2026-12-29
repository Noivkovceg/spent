/** One thing that stood out, as a screen reader says it: its sentences in a row, one full stop between two. */
import React from 'react';
import {screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {FindingCard} from '../../../../../src/features/review/components/FindingCard';
import {renderWithTheme} from '../../../../harness/render';

it('reads its sentences one after another', async () => {
  await renderWithTheme(
    <FindingCard
      title="Taxi adds up to TMT 360"
      body={['12 times, about TMT 30 each.', 'Taxi to the market and others like them together.']}
      icon="wallet"
      goalSet={false}
    />,
  );
  expect(
    screen.getByLabelText(
      'Taxi adds up to TMT 360. 12 times, about TMT 30 each. Taxi to the market and others like them together.',
    ),
  ).toBeOnTheScreen();
});
