import {useMemo} from 'react';
import {useWindowDimensions} from 'react-native';
import {appSessions, foldApps, type AppMark, type AppSession} from '../../../domain/appUse';
import type {PlacedBlock} from '../../../domain/blocks';
import type {CalendarDay, CalendarThing, PlacedPayment} from '../../../domain/calendarDay';
import {
  foldMoney,
  heightOf,
  layOutBands,
  layOutCards,
  spaceOut,
  type LaidBand,
  type LaidCard,
  type MoneyMark,
  type TimeScale,
} from '../../../domain/dayLayout';
import type {ScreenDay} from '../../../domain/screenTime';
import {daySpan} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {hourHeight, leastHeight, timelineScale} from '../timelineLook';

/** One side of the time line, laid out: everything on it where it is drawn. */
export interface TrackLayout {
  bands: readonly LaidBand<PlacedBlock>[];
  cards: readonly LaidCard<CalendarThing>[];
}

/** One line of the column beside the cards. */
type SideLine = {top: number} & ({kind: 'money'; mark: MoneyMark<PlacedPayment>} | {kind: 'apps'; mark: AppMark});

/** The column beside the cards: when the phone was in use, and in words the apps and the money. */
export interface SideLayout {
  sessions: readonly AppSession[];
  lines: readonly SideLine[];
}

/** A line's height at the ordinary text size, with a gap. */
export const SIDE_LINE = 22;
/** Apps opened within half an hour of each other are one line; zoomed in, only those as near on the page. */
const APPS_APART_MINUTES = 30;

/** Which hours there are, each `hour` tall; the same for as long as the day, the zoom and the text size are. */
export const useTimeScale = (day: IsoDay, hour: number): {scale: TimeScale; least: number} => {
  const {fontScale} = useWindowDimensions();
  return useMemo(() => ({scale: {window: daySpan(day), hour}, least: leastHeight(fontScale)}), [day, hour, fontScale]);
};

/**
 * The day laid out: one side with what happened and what is still planned, or, to compare them, the
 * plan as it was made and what really happened. Worked out again only when the day itself changes.
 */
export const useDayLayout = (picture: CalendarDay, compare: boolean, scale: TimeScale, least: number) =>
  useMemo((): {plan: TrackLayout | null; real: TrackLayout} => {
    const bands = layOutBands(picture.blocks, scale);
    return compare
      ? {
          plan: {bands: layOutBands(picture.usual, scale), cards: layOutCards(picture.plans, scale, least)},
          real: {bands, cards: layOutCards(picture.done, scale, least)},
        }
      : {plan: null, real: {bands, cards: layOutCards([...picture.done, ...picture.open], scale, least)}};
  }, [picture, compare, scale, least]);

/** The column beside the cards, or null on a day with neither money nor apps in it. */
export const useSideLane = (
  payments: CalendarDay['payments'],
  phone: ScreenDay | null,
  scale: TimeScale,
): SideLayout | null => {
  const {fontScale} = useWindowDimensions();
  const apart = SIDE_LINE * timelineScale(fontScale);
  return useMemo(() => {
    const sessions = phone ? appSessions(phone) : [];
    const lines = [
      ...foldMoney(payments, scale, apart).map(mark => ({kind: 'money' as const, mark, top: mark.top - apart / 2})),
      ...foldApps(sessions, scale, (APPS_APART_MINUTES / 60) * hourHeight(fontScale)).map(mark => ({
        kind: 'apps' as const,
        mark,
        top: mark.top,
      })),
    ].sort((a, b) => a.top - b.top);
    const tops = spaceOut(
      lines.map(({top}) => top),
      apart,
      heightOf(scale),
    );
    return sessions.length > 0 || lines.length > 0
      ? {sessions, lines: lines.map((line, index) => ({...line, top: tops[index] ?? line.top}))}
      : null;
  }, [payments, phone, scale, apart, fontScale]);
};
