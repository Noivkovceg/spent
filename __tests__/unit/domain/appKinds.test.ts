/** What an app is for: what the user said first, then what it is known for. */
import {gatherByKind, kindOfApp} from '../../../src/domain/appKinds';

const use = (app: string, ms: number) => ({app, name: app, ms, opens: 1});

it('knows apps many people have, and lets the user say otherwise', () => {
  expect(kindOfApp('org.telegram.messenger', new Map())).toBe('chat');
  expect(kindOfApp('com.example.unheard', new Map())).toBe('other');
  expect(kindOfApp('org.telegram.messenger', new Map([['org.telegram.messenger', 'study']]))).toBe('study');
  expect(kindOfApp('org.telegram.messenger', new Map([['org.telegram.messenger', 'other']]))).toBe('other');
});

it('gathers the apps by it, the longest first and what is not sorted last', () => {
  const kinds = gatherByKind(
    [use('com.example.unheard', 90), use('com.whatsapp', 20), use('com.ichi2.anki', 30), use('com.discord', 15)],
    new Map(),
  );
  expect(kinds.map(({kind, ms, apps}) => [kind, ms, apps.map(({app}) => app)])).toEqual([
    ['chat', 35, ['com.whatsapp', 'com.discord']],
    ['study', 30, ['com.ichi2.anki']],
    ['other', 90, ['com.example.unheard']],
  ]);
  expect(gatherByKind([], new Map())).toEqual([]);
});
