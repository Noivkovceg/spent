import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import type {AppKindRow} from '../database/models/AppKindRow';
import {assertUserId} from './assertUserId';
import {APP_KINDS, type AppKind} from '../../domain/appKinds';
import {oneOf} from '../../domain/oneOf';

/** What the user said their apps are for (schema v12), a row an app. */

const rowsOf = () => database.get<AppKindRow>('app_kinds');

/** By Android's name of the app; one that is not here was never said. */
export const getAppKinds = async (userId: string): Promise<Map<string, AppKind>> =>
  new Map(
    (await rowsOf().query(Q.where('user_id', userId)).fetch()).map(({app, kind}) => [app, oneOf(APP_KINDS, kind)]),
  );

export const setAppKind = async (userId: string, app: string, kind: AppKind): Promise<void> => {
  assertUserId(userId, 'app kind');
  await database.write(async () => {
    const [row] = await rowsOf().query(Q.where('user_id', userId), Q.where('app', app)).fetch();
    if (row) {
      await row.update(known => {
        known.kind = kind;
      });
      return;
    }
    await rowsOf().create(made => {
      made.userId = userId;
      made.app = app;
      made.kind = kind;
    });
  });
};
