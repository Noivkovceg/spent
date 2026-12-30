/** The one way back to now. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {BackToNow} from '../../../../src/ui/molecules/BackToNow';
import {renderInApp} from '../../../harness/render';

it('is there only away from now, and says where it goes', async () => {
  const onPress = jest.fn();
  const {rerender} = await renderInApp(<BackToNow away={false} label="This week" onPress={onPress} />);
  expect(screen.queryByTestId('go-now')).toBeNull();
  await rerender(<BackToNow away label="This week" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', {name: 'This week'}));
  expect(onPress).toHaveBeenCalledTimes(1);
});
