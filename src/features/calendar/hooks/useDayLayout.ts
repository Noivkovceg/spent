import {useMemo} from 'react';
import {useWindowDimensions} from 'react-native';
import type {PlacedBlock} from '../../../domain/blocks';
import type {CalendarDay, CalendarThing, PlacedPayment} from '../../../domain/calendarDay';
import {
  foldMoney,
  layOutBands,
  layOutCards,
  type LaidBand,
  type LaidCard,
  type MoneyMark,
  type TimeScale,
} from '../../../domain/dayLayout';
import {daySpan} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {hourHeight, leastHeight} from '../timelineLook';

/** One side of the time line, laid out: everything on it where it is drawn. */
export interface TrackLayout {
  bands: readonly LaidBand<PlacedBlock>[];
  cards: readonly LaidCard<CalendarThing>[];
  marks: readonly MoneyMark<PlacedPayment>[];
}

/** Marks closer together than this become one: a mark's height and a gap. */
const MARKS_APART = 26;
const NO_MARKS: TrackLayout['marks'] = [];

/** How tall an hour is and which hours there are; the same for as long as the day and the text size are. */
export const useTimeScale = (day: IsoDay): {scale: TimeScale; least: number} => {
  const {fontScale} = useWindowDimensions();
  return useMemo(
    () => ({scale: {window: daySpan(day), hour: hourHeight(fontScale)}, least: leastHeight(fontScale)}),
    [day, fontScale],
  );
};

/**
 * The day laid out: one side with what happened and what is still planned, or, to compare them, the
 * plan as it was made and what really happened. Worked out again only when the day itself changes.
 */
export const useDayLayout = (picture: CalendarDay, compare: boolean, scale: TimeScale, least: number) =>
  useMemo((): {plan: TrackLayout | null; real: TrackLayout} => {
    const marks = foldMoney(picture.payments, scale, MARKS_APART);
    const bands = layOutBands(picture.blocks, scale);
    return compare
      ? {
          plan: {
            bands: layOutBands(picture.usual, scale),
            cards: layOutCards(picture.plans, scale, least),
            marks: NO_MARKS,
          },
          real: {bands, cards: layOutCards(picture.done, scale, least), marks},
        }
      : {plan: null, real: {bands, cards: layOutCards([...picture.done, ...picture.open], scale, least), marks}};
  }, [picture, compare, scale, least]);
