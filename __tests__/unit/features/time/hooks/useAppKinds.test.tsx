/** What the user's apps are for is read, and read again once it is said. Real LokiJS database. */
import {act, waitFor} from '@testing-library/react-native';
import {useAppKinds} from '../../../../../src/features/time/hooks/useAppKinds';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

it('what was said shows at once', async () => {
  await seedAccounts();
  const {result} = await renderHookInApp(() => useAppKinds());
  await waitFor(() => expect(result.current.said?.size).toBe(0));
  await act(async () => result.current.say('com.example.reader', 'reading'));
  await waitFor(() => expect(result.current.said?.get('com.example.reader')).toBe('reading'));
});
