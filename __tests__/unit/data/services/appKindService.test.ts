/** What the user said an app is for: one row an app, changed in its place. Real LokiJS database. */
import {database} from '../../../../src/data/database/database';
import {getAppKinds, setAppKind} from '../../../../src/data/services/appKindService';
import {seedAccounts} from '../../../harness/accountsSeed';

it('keeps one answer an app, the last one', async () => {
  const {userId} = await seedAccounts();
  await setAppKind(userId, 'com.example.chat', 'chat');
  await setAppKind(userId, 'com.example.chat', 'study');
  await setAppKind(userId, 'com.example.maps', 'maps');
  expect(Object.fromEntries(await getAppKinds(userId))).toEqual({
    'com.example.chat': 'study',
    'com.example.maps': 'maps',
  });
  expect(await database.get('app_kinds').query().fetchCount()).toBe(2);
  expect((await getAppKinds('somebody else')).size).toBe(0);
});
