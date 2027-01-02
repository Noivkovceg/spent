import {oneOf} from './oneOf';
import type {AppUse} from './screenTime';

/** What an app is for, so that Stats can say what kind of time the phone took. First: what is not sorted. */
export const APP_KINDS = [
  'other',
  'study',
  'work',
  'chat',
  'social',
  'video',
  'music',
  'reading',
  'games',
  'maps',
  'shopping',
] as const;
export type AppKind = (typeof APP_KINDS)[number];

/** Apps many people have, by Android's own name for them: a start, which the user may change for any of them. */
const KNOWN: Readonly<Record<Exclude<AppKind, 'other'>, readonly string[]>> = {
  study: [
    'com.ichi2.anki',
    'com.duolingo',
    'org.khanacademy.android',
    'com.quizlet.quizletandroid',
    'org.coursera.android',
    'com.google.android.apps.classroom',
    'com.memrise.android.memrisecompanion',
    'com.photomath.photomath',
    'com.udemy.android',
    'com.busuu.android.enc',
    'com.google.android.apps.translate',
    'ru.yandex.translate',
    'com.openai.chatgpt',
    'com.anthropic.claude',
  ],
  work: [
    'com.google.android.gm',
    'com.microsoft.office.outlook',
    'com.microsoft.office.word',
    'com.microsoft.office.excel',
    'com.microsoft.office.powerpoint',
    'com.microsoft.office.officehubrow',
    'com.microsoft.teams',
    'com.Slack',
    'us.zoom.videomeetings',
    'notion.id',
    'com.google.android.apps.docs',
    'com.google.android.apps.docs.editors.docs',
    'com.google.android.apps.docs.editors.sheets',
    'com.google.android.apps.docs.editors.slides',
    'com.google.android.keep',
    'com.google.android.calendar',
    'com.google.android.apps.meetings',
    'com.trello',
    'com.todoist',
    'md.obsidian',
    'ru.yandex.mail',
    'ru.mail.mailapp',
  ],
  chat: [
    'org.telegram.messenger',
    'org.telegram.messenger.web',
    'org.thunderdog.challegram',
    'com.whatsapp',
    'com.whatsapp.w4b',
    'com.imo.android.imoim',
    'com.viber.voip',
    'com.facebook.orca',
    'org.thoughtcrime.securesms',
    'jp.naver.line.android',
    'com.tencent.mm',
    'com.discord',
    'com.skype.raider',
    'com.google.android.apps.messaging',
    'com.google.android.dialer',
    'com.android.incallui',
    'com.android.mms',
    'com.google.android.contacts',
    'com.link.messages.sms',
  ],
  social: [
    'com.instagram.android',
    'com.instagram.barcelona',
    'com.facebook.katana',
    'com.facebook.lite',
    'com.twitter.android',
    'com.zhiliaoapp.musically',
    'com.ss.android.ugc.trill',
    'com.snapchat.android',
    'com.pinterest',
    'com.reddit.frontpage',
    'com.linkedin.android',
    'com.vkontakte.android',
    'ru.ok.android',
    'com.tumblr',
    'com.bereal.ft',
  ],
  video: [
    'com.google.android.youtube',
    'app.revanced.android.youtube',
    'com.netflix.mediaclient',
    'tv.twitch.android.app',
    'com.amazon.avod.thirdpartyclient',
    'com.disney.disneyplus',
    'org.videolan.vlc',
    'com.mxtech.videoplayer.ad',
    'ru.kinopoisk',
    'ru.rutube.app',
    'com.google.android.videos',
  ],
  music: [
    'com.spotify.music',
    'com.google.android.apps.youtube.music',
    'com.soundcloud.android',
    'com.apple.android.music',
    'ru.yandex.music',
    'com.shazam.android',
    'deezer.android.app',
    'com.miui.player',
    'com.google.android.apps.podcasts',
  ],
  reading: [
    'com.amazon.kindle',
    'com.google.android.apps.books',
    'com.google.android.apps.magazines',
    'org.wikipedia',
    'com.medium.reader',
    'com.adobe.reader',
    'org.readera',
    'com.flyersoft.moonreader',
    'com.faultexception.reader',
    'wp.wattpad',
    'com.goodreads',
    'flipboard.app',
  ],
  games: [
    'com.supercell.clashofclans',
    'com.supercell.clashroyale',
    'com.supercell.brawlstars',
    'com.tencent.ig',
    'com.dts.freefireth',
    'com.mojang.minecraftpe',
    'com.roblox.client',
    'com.king.candycrushsaga',
    'com.chess',
    'org.lichess.mobileapp',
    'com.mobile.legends',
    'com.kiloo.subwaysurf',
    'com.google.android.play.games',
    'com.activision.callofduty.shooter',
    'com.miHoYo.GenshinImpact',
  ],
  maps: [
    'com.google.android.apps.maps',
    'ru.yandex.yandexmaps',
    'ru.yandex.yandexnavi',
    'com.waze',
    'com.mapswithme.maps.pro',
    'app.organicmaps',
    'ru.dublgis.dgismobile',
    'com.ubercab',
    'ru.yandex.taxi',
    'com.booking',
    'com.airbnb.android',
  ],
  shopping: [
    'com.amazon.mShop.android.shopping',
    'com.alibaba.aliexpresshd',
    'com.ebay.mobile',
    'com.einnovation.temu',
    'com.zzkko',
    'ru.ozon.app.android',
    'com.wildberries.ru',
    'com.trendyol.app',
    'com.android.vending',
  ],
};
const KIND_OF_KNOWN: ReadonlyMap<string, AppKind> = new Map(
  Object.entries(KNOWN).flatMap(([kind, apps]) => apps.map(app => [app, oneOf(APP_KINDS, kind)] as const)),
);

/** What the user said it is for, else what it is known for. */
export const kindOfApp = (app: string, said: ReadonlyMap<string, AppKind>): AppKind =>
  said.get(app) ?? KIND_OF_KNOWN.get(app) ?? 'other';

export interface KindUse {
  kind: AppKind;
  ms: number;
  /** Its apps, in the order given. */
  apps: AppUse[];
}

/** The apps gathered by what they are for, the longest first and what is not sorted last. */
export const gatherByKind = (apps: readonly AppUse[], said: ReadonlyMap<string, AppKind>): KindUse[] => {
  const kinds = new Map<AppKind, KindUse>();
  for (const app of apps) {
    const kind = kindOfApp(app.app, said);
    const use = kinds.get(kind) ?? {kind, ms: 0, apps: []};
    use.ms += app.ms;
    use.apps.push(app);
    kinds.set(kind, use);
  }
  return [...kinds.values()].sort((a, b) => Number(a.kind === 'other') - Number(b.kind === 'other') || b.ms - a.ms);
};
