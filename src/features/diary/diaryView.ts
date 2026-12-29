import {createMmkvPreference, oneOf} from '../../platform/mmkvPreference';

/** The entries as cards side by side, or one under another. */
const DIARY_VIEWS = ['cards', 'list'] as const;
type DiaryView = (typeof DIARY_VIEWS)[number];

export const diaryViewPreference = createMmkvPreference<DiaryView>('diaryView', oneOf(DIARY_VIEWS), 'cards');
