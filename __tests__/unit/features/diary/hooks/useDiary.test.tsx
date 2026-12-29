/** The entries a page shows: read again when one is written, and without one that was just deleted. */
import {act, waitFor} from '@testing-library/react-native';
import {createDiaryEntry, getDiary} from '../../../../../src/data/services/diaryService';
import {useDiary, useDiaryOn} from '../../../../../src/features/diary/hooks/useDiary';
import {useUndo} from '../../../../../src/ui/context/UndoContext';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

it('all of them, or those of a day, less one whose deletion can still be undone', async () => {
  const {userId} = await seedAccounts();
  const rain = await createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain'});
  const sun = await createDiaryEntry(userId, {day: '2026-11-06', body: 'Sun'});
  const {result} = await renderHookInApp(() => ({all: useDiary(), day: useDiaryOn('2026-11-06'), undo: useUndo()}));
  const ids = (entries: ReturnType<typeof useDiary>) => entries?.map(({id}) => id);
  await waitFor(() => expect(ids(result.current.all)?.sort()).toEqual([rain, sun].sort()));
  await waitFor(() => expect(ids(result.current.day)).toEqual([sun]));

  let evening = '';
  await act(async () => {
    evening = await createDiaryEntry(userId, {day: '2026-11-06', minute: 1200, body: 'Stars'});
  });
  await waitFor(() => expect(ids(result.current.day)).toEqual([sun, evening]));
  await act(async () =>
    result.current.undo.offer({
      message: 'Deleted',
      undoLabel: 'Undo',
      announce: 'Deleted',
      hides: sun,
      commit: async () => undefined,
      onFailed: async () => undefined,
    }),
  );
  expect(ids(result.current.day)).toEqual([evening]);
  expect(await getDiary(userId)).toHaveLength(3);
});
