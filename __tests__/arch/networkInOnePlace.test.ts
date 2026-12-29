/**
 * Spent uses the internet for one thing, a newer version of itself, in the build published on GitHub (3.2).
 * The permission is the whole app's, so this keeps the rest away from it: one Kotlin class opens a
 * connection, it knows one address, and nothing in the app's own code asks the network for anything.
 * Checked on the real tree; the last case shows that each rule catches what it is for.
 */
import fs from 'node:fs';
import path from 'node:path';
import {REPO_ROOT, relativeTo} from '../harness/paths';

const ONE_PLACE = 'android/app/src/foss/java/com/anotherwhy/zero/updates/GitHub.kt';

/** What opens a connection on Android, by any of the usual ways. */
const KOTLIN_NETWORK =
  /\bjava\.net\.(?!URI\b|URLEncoder\b|URLDecoder\b)|\bjavax\.net\b|\bokhttp3?\b|\bjava\.nio\.channels\.\w*Socket|\bandroid\.webkit\b|\bDownloadManager\b/;

/** What opens one in JavaScript, and a picture or a page fetched by its address. */
const JS_NETWORK =
  /(?<![\w.])fetch\(|\bXMLHttpRequest\b|\bnew WebSocket\b|\bEventSource\b|\bsendBeacon\b|\bdownloadFile\(|\buploadFiles\(|uri:\s*['"`]https?:/;

const sourcesUnder = (dir: string, kind: RegExp): string[] =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourcesUnder(full, kind) : kind.test(entry.name) ? [full] : [];
  });

/** The code without its comments: a sentence about the network is not a use of it. */
const codeOf = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

const offenders = (files: string[], rule: RegExp): string[] =>
  files.filter(file => rule.test(codeOf(fs.readFileSync(file, 'utf8')))).map(file => relativeTo(file));

const under = (...parts: string[]) => path.join(REPO_ROOT, ...parts);

it('one Kotlin class opens a connection, in the build from GitHub only', () => {
  const app = fs
    .readdirSync(under('android/app/src'))
    .filter(set => !/test/i.test(set))
    .flatMap(set => sourcesUnder(under('android/app/src', set), /\.(kt|java)$/));
  expect(app.length).toBeGreaterThan(50);
  expect(offenders(app, KOTLIN_NETWORK)).toEqual([ONE_PLACE]);
});

it('that class knows one address, and keeps to it', () => {
  const code = codeOf(fs.readFileSync(under(ONE_PLACE), 'utf8'));
  expect(code.match(/https?:\/\/[^"\s]*/g)).toEqual(['https://github.com/Noivkovceg/spent/releases']);
  expect(code).toMatch(/instanceFollowRedirects = false/);
  expect(code).toMatch(/"User-Agent", "Spent"/);
});

it('nothing in the app’s own JavaScript asks the network', () => {
  const app = [...sourcesUnder(under('src'), /\.tsx?$/), under('App.tsx'), under('index.js')];
  expect(offenders(app, JS_NETWORK)).toEqual([]);
});

it('only that build asks for the permission', () => {
  const holders = fs
    .readdirSync(under('android/app/src'))
    .flatMap(set => sourcesUnder(under('android/app/src', set), /^AndroidManifest\.xml$/))
    .filter(file => /uses-permission[^>]*android\.permission\.INTERNET"/.test(fs.readFileSync(file, 'utf8')))
    .map(file => relativeTo(file));
  // debug is Metro's, and never leaves the desk.
  expect(holders.sort()).toEqual([
    'android/app/src/debug/AndroidManifest.xml',
    'android/app/src/foss/AndroidManifest.xml',
  ]);
});

it('each rule catches what it is for', () => {
  for (const line of ['import java.net.URL', 'import okhttp3.OkHttpClient', 'import android.webkit.WebView']) {
    expect(KOTLIN_NETWORK.test(codeOf(line))).toBe(true);
  }
  expect(KOTLIN_NETWORK.test('import java.net.URLEncoder')).toBe(false);
  for (const line of ['await fetch(url)', 'new XMLHttpRequest()', "source={{uri: 'https://example.com/a.png'}}"]) {
    expect(JS_NETWORK.test(codeOf(line))).toBe(true);
  }
  expect(JS_NETWORK.test('await rows.query().fetch()')).toBe(false);
  expect(JS_NETWORK.test(codeOf('// it could fetch(url)'))).toBe(false);
});
