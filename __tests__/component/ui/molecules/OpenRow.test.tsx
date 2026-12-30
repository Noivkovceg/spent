/** Under a chart: the part tapped, with its figure, and the way to what is behind it. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {OpenRow} from '../../../../src/ui/molecules/OpenRow';
import {renderInApp} from '../../../harness/render';

it('says the part and its figure at once, and opens it', async () => {
  const open = jest.fn();
  await renderInApp(<OpenRow label="Every Monday" figure="2 h" onPress={open} />);
  await fireEvent.press(screen.getByRole('button', {name: 'Every Monday, 2 h'}));
  expect(open).toHaveBeenCalledTimes(1);
});
