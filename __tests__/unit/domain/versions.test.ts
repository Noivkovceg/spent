/** Which of two versions is the later one (updates from GitHub, Spent 3.2). */
import {isNewerVersion} from '../../../src/domain/versions';

it.each([
  ['3.2.0', '3.1.0', true],
  ['3.10.0', '3.9.2', true],
  ['4.0.0', '3.99.99', true],
  ['3.1.1', '3.1.0', true],
  ['3.1.0', '3.1.0', false],
  ['3.0.9', '3.1.0', false],
  ['2.9.9', '3.0.0', false],
])('%s after %s: %s', (version, than, expected) => {
  expect(isNewerVersion(version, than)).toBe(expected);
});

it.each(['', '3.2', 'v3.2.0', '3.2.0-beta', '3.2.0.1', 'latest', '99999.0.0'])('%p is no version', text => {
  expect(isNewerVersion(text, '3.1.0')).toBe(false);
  expect(isNewerVersion('3.1.0', text)).toBe(false);
});
