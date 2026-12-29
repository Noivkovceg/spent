/** A row of the diary: its columns by their names, as a backup and the services read them. */
import {database} from '../../../../../src/data/database/database';
import {DiaryEntryRow} from '../../../../../src/data/database/models/DiaryEntryRow';

it('reads and writes every column of its table, which is its own', async () => {
  const made = await database.write(() =>
    database.get<DiaryEntryRow>('diary_entries').create(row => {
      row.userId = 'u1';
      row.day = '2026-11-06';
      row.minute = 0;
      row.isList = true;
      row.pinned = true;
      row.archivedAt = 5;
    }),
  );
  expect(made).toBeInstanceOf(DiaryEntryRow);
  expect(made._raw).toMatchObject({
    user_id: 'u1',
    day: '2026-11-06',
    minute: 0,
    is_list: true,
    pinned: true,
    archived_at: 5,
    title: '',
    labels: '',
    photos: '',
  });
  expect(made.createdAt).toBeInstanceOf(Date);
});
