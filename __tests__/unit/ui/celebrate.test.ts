/** The confetti's bell (Spent): rung once for each thing. */
import {celebrate, onCelebrate} from '../../../src/ui/celebrate';

it('rings once for each thing that is done, and not for those who left', () => {
  const heard = jest.fn();
  const stop = onCelebrate(heard);
  celebrate('habits 2026-11-05');
  celebrate('habits 2026-11-05');
  expect(heard).toHaveBeenCalledTimes(1);
  celebrate('habits 2026-11-06');
  expect(heard).toHaveBeenCalledTimes(2);
  stop();
  celebrate('tasks 2026-11-06');
  expect(heard).toHaveBeenCalledTimes(2);
});
