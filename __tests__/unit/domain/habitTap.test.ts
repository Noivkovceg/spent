/** What taking a tick back leaves behind. */
import {untickOf} from '../../../src/domain/habitTap';

it('leaves nothing said, unless a note would be lost or a timer would tick it again', () => {
  expect(untickOf({source: 'hand', note: ''})).toBe('nothing');
  expect(untickOf({source: 'import', note: ''})).toBe('nothing');
  expect(untickOf({source: 'hand', note: 'With Ann'})).toBe('missed');
  expect(untickOf({source: 'timer', note: ''})).toBe('missed');
});
