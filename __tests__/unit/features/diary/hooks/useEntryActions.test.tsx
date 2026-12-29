/** What an entry's menu does: pin, put away with a way back, make it something to do, hand it to another app. */
import '../../../../../src/i18n';
import {Share} from 'react-native';
import {act, screen, fireEvent, waitFor} from '@testing-library/react-native';
import {createDiaryEntry, getDiaryEntry, type DiaryFields} from '../../../../../src/data/services/diaryService';
import {useEntryActions} from '../../../../../src/features/diary/hooks/useEntryActions';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
afterEach(() => jest.restoreAllMocks());

const start = async (fields: Partial<DiaryFields>) => {
  const {userId} = await seedAccounts();
  const id = await createDiaryEntry(userId, {day: '2026-11-06', ...fields});
  const {result} = await renderHookInApp(() => useEntryActions());
  const entry = async () => {
    const found = await getDiaryEntry(userId, id);
    if (!found) {
      throw new Error('the entry is gone');
    }
    return found;
  };
  const choose = async (name: string) => {
    const now = await entry();
    await act(async () => {
      result.current
        .actionsFor(now)
        .find(action => action.name === name)
        ?.onPress();
    });
  };
  const names = async () => result.current.actionsFor(await entry()).map(({name}) => name);
  return {entry, choose, names};
};

it('one put away has no pin to press, and Undo brings it back pinned as it was', async () => {
  const {entry, choose, names} = await start({body: 'Rain'});
  await choose('pin');
  await waitFor(async () => expect((await entry()).pinned).toBe(true));
  expect(await names()).toEqual(['pin', 'archive', 'task', 'share']);
  await choose('archive');
  await waitFor(async () => expect((await entry()).archivedAt).not.toBeNull());
  expect(await names()).toEqual(['archive', 'task', 'share']);
  await fireEvent.press(await screen.findByText('Undo'));
  await waitFor(async () => expect(await entry()).toMatchObject({archivedAt: null, pinned: true}));
});

it('a task is offered its name, no longer than a task’s may be; a list is shared with its boxes', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction', activityType: undefined});
  const long = 'Buy everything for the new year '.repeat(3).trim();
  const {choose} = await start({title: long, body: '[x] Tree\n[ ] Lights', isList: true});
  await choose('task');
  expect(navigate).toHaveBeenLastCalledWith('TaskScreen', {title: long.slice(0, 50).trim()});
  await choose('share');
  expect(share).toHaveBeenCalledWith({message: `${long}\n\n☑ Tree\n☐ Lights`});
});
