/** Where the diary's pictures are (Spent): the folder PhotoFiles.kt fills. */
import RNFS from 'react-native-fs';
import {readFileSync} from 'node:fs';
import {photoUri} from '../../../src/platform/photoUri';
import {photoName} from '../../harness/diaryEntry';
import {fromRoot} from '../../harness/paths';

it('is the folder the Kotlin side writes to', () => {
  expect(photoUri(photoName(1))).toBe(`file://${RNFS.DocumentDirectoryPath}/diary/${photoName(1)}`);
  const kotlin = readFileSync(
    fromRoot('android', 'app', 'src', 'main', 'java', 'com', 'anotherwhy', 'zero', 'photos', 'PhotoFiles.kt'),
    'utf8',
  );
  expect(kotlin).toContain('File(context.filesDir, "diary")');
});
