/**
 * The app's icon follows the accent colour (Spent): Android can only change over between names written in
 * the manifest, so there is one for every accent in src/ui/accents.ts, each with its own icon in that
 * accent's colours. Exactly one is on in a fresh install, and it has the name the icon always had: a home
 * screen that already shows the app keeps it where it is.
 */
import fs from 'node:fs';
import {fromRoot} from '../harness/paths';
import {ACCENTS, ACCENT_NAMES, type AccentName} from '../../src/ui/accents';

const android = (...parts: string[]): string =>
  fs.readFileSync(fromRoot('android', 'app', 'src', 'main', ...parts), 'utf8');

const DEFAULT = ACCENT_NAMES[0];
const className = (accent: AccentName): string =>
  accent === DEFAULT ? 'MainActivity' : `icon.${accent.charAt(0).toUpperCase()}${accent.slice(1)}`;
const iconName = (accent: AccentName): string => (accent === DEFAULT ? 'ic_launcher' : `ic_launcher_${accent}`);

const aliases = [...android('AndroidManifest.xml').matchAll(/<activity-alias([\s\S]*?)<\/activity-alias>/g)].map(
  ([, body]) => body ?? '',
);
const aliasOf = (accent: AccentName): string =>
  aliases.find(body => body.includes(`android:name=".${className(accent)}"`)) ?? '';

const colorsOf = (dir: string): Record<string, string> =>
  Object.fromEntries(
    [...android('res', dir, 'accent_colors.xml').matchAll(/<color name="(\w+)">(#[0-9A-F]{6})</g)].map(
      ([, name, value]) => [name, value],
    ),
  );

it('has one name on the home screen for each accent, and only the default is on', () => {
  expect(aliases).toHaveLength(ACCENT_NAMES.length);
  expect(ACCENT_NAMES.filter(accent => aliasOf(accent).includes('android:enabled="true"'))).toEqual([DEFAULT]);
  // The activity behind them is not on the home screen itself: there would be two icons.
  const activities = [...android('AndroidManifest.xml').matchAll(/<activity\s[\s\S]*?(?:\/>|<\/activity>)/g)].join('');
  expect(activities).toContain('android:name=".AppActivity"');
  expect(activities).not.toContain('android.intent.category.LAUNCHER');
});

it.each(ACCENT_NAMES)('%s opens the app, with its own icon and the shortcuts', accent => {
  const alias = aliasOf(accent);
  expect(alias).toContain('android:targetActivity=".AppActivity"');
  expect(alias).toContain('android:exported="true"');
  expect(alias).toContain(`android:icon="@mipmap/${iconName(accent)}"`);
  expect(alias).toContain('android.intent.category.LAUNCHER');
  expect(alias).toContain('android:resource="@xml/shortcuts"');
  // The name Kotlin switches on is the one in the manifest.
  expect(android('java', 'com', 'anotherwhy', 'zero', 'AppIcon.kt')).toContain(
    `${accent.toUpperCase()}("${className(accent)}", R.color.accent_${accent}, R.mipmap.${iconName(accent)})`,
  );
});

it.each(ACCENT_NAMES)("%s has the accent's own colours", accent => {
  const light = colorsOf('values');
  const dark = colorsOf('values-night');
  expect([light[`accent_${accent}`], dark[`accent_${accent}`]]).toEqual([
    ACCENTS[accent].light.accent,
    ACCENTS[accent].dark.accent,
  ]);
  expect([light[`icon_${accent}`], dark[`icon_${accent}`]]).toEqual([
    ACCENTS[accent].light.accent,
    ACCENTS[accent].dark.hero,
  ]);
  for (const dir of ['mipmap-anydpi-v26', 'mipmap-anydpi-v33']) {
    expect(android('res', dir, `${iconName(accent)}.xml`)).toContain(`@color/icon_${accent}"`);
  }
});
