/** What an entry of the diary is called (Spent): its words, or its photos when it has none. */
import '../../../../src/i18n';
import {useEntryName} from '../../../../src/ui/hooks/useEntryName';
import {diaryEntry, photoName} from '../../../harness/diaryEntry';
import {renderHookInApp} from '../../../harness/render';

it('is its words, or how many photos it has', async () => {
  const {result} = await renderHookInApp(() => useEntryName());
  const photos = [1, 2].map(figure => ({name: photoName(figure), width: 4, height: 3}));
  expect(result.current(diaryEntry({body: 'Rain\nall day', photos}))).toBe('Rain');
  expect(result.current(diaryEntry({body: '', photos}))).toBe('2 photos');
  expect(result.current(diaryEntry({body: '', photos: photos.slice(1)}))).toBe('Photo');
});
