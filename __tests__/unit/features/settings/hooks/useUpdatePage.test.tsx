/** What the Updates page is given: the version its buttons act on, and none where there is none. */
import {act} from '@testing-library/react-native';
import {downloadUpdate, type UpdateState} from '../../../../../src/data/updates';
import {useUpdatePage} from '../../../../../src/features/settings/hooks/useUpdatePage';
import '../../../../../src/i18n';
import {renderHookInApp} from '../../../../harness/render';

let mockState: UpdateState = {phase: 'idle'};
jest.mock('../../../../../src/data/updates', () => ({
  updatesHere: () => 'page',
  getUpdateState: () => mockState,
  subscribeUpdateState: () => () => undefined,
  downloadUpdate: jest.fn(() => Promise.resolve()),
}));

it('downloads the version that was found, and nothing while there is none', async () => {
  const none = await renderHookInApp(() => useUpdatePage());
  await act(async () => none.result.current.download());
  expect(downloadUpdate).not.toHaveBeenCalled();
  mockState = {phase: 'found', version: '3.2.0'};
  const found = await renderHookInApp(() => useUpdatePage());
  expect(found.result.current.replaces).toBe(false);
  await act(async () => found.result.current.download());
  expect(downloadUpdate).toHaveBeenCalledWith('3.2.0');
});
