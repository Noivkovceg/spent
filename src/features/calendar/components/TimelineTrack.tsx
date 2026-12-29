import React, {useMemo} from 'react';
import {Pressable, StyleSheet} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {RADIUS} from '../../../ui/globalStyles';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {CalendarThing} from '../../../domain/calendarDay';
import type {TimeScale} from '../../../domain/dayLayout';
import type {TrackLayout} from '../hooks/useDayLayout';
import {AIR} from '../timelineLook';
import {BlockBand} from './BlockBand';
import {NowLine} from './NowLine';
import {TimelineCard, type CardLook} from './TimelineCard';

export interface TrackActions {
  onOpenThing: (key: string) => void;
  onOpenBlock: (key: string) => void;
  onOpenMoney: (key: string) => void;
}

interface TimelineTrackProps extends TrackLayout, TrackActions {
  left: number;
  width: number;
  /** How wide the strip with the blocks' names is. */
  lane: number;
  scale: number;
  scrolled: SharedValue<number>;
  /** Half the width (the comparison): money on a card is a glyph, and the card keeps its words. */
  narrow: boolean;
  /** Given on the side of what was done: now is drawn across it, under its cards. */
  nowOn?: TimeScale;
}

/** A mark's height; it is tapped in a box of 48. */
const MARK = 22;
/** Words of a card beside a mark end before it. */
const MARK_ROOM = 66;
const GLYPH_ROOM = 24;
const MARK_SLOP = {top: 13, bottom: 13, left: 10, right: 10};

const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');

const lookOf = (thing: CalendarThing): CardLook =>
  thing.kind === 'entry'
    ? thing.entry.endAt === null
      ? 'running'
      : 'done'
    : thing.task.doneAt === null
      ? 'planned'
      : 'ticked';

/**
 * One side of the time line: its blocks, the cards standing on them, and the money at its time. The
 * side with money ends where the line does.
 */
export const TimelineTrack: React.FC<TimelineTrackProps> = React.memo(
  ({bands, cards, marks, left, width, lane, scale, scrolled, narrow, nowOn, onOpenThing, onOpenBlock, onOpenMoney}) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const categoryOf = useTimeCategories();
    const formatDuration = useFormatDuration();
    const formatAmount = useFormatAmount();
    // With no block all day the cards take the strip's room as well.
    const strip = bands.length > 0 ? lane + AIR : 0;
    const room = width - strip - AIR;
    const besideMoney = useMemo(
      () => (top: number, height: number) =>
        marks.some(mark => mark.top + MARK / 2 > top && mark.top - MARK / 2 < top + height),
      [marks],
    );

    return (
      <>
        {bands.map(({about, top, height, fromBefore, goesOn, length}) => (
          <BlockBand
            key={about.key}
            id={about.key}
            title={about.title}
            length={formatDuration(length)}
            // Said piece by piece, so the times and the length belong together.
            spoken={t('schedule.blockSpoken', {
              title: about.title,
              from: clock(about.start),
              to: clock(about.end),
              length: formatDuration(about.end - about.start),
            })}
            color={about.color}
            top={top}
            height={height}
            left={left}
            width={width}
            lane={lane}
            fromBefore={fromBefore}
            goesOn={goesOn}
            scale={scale}
            scrolled={scrolled}
            onPress={onOpenBlock}
          />
        ))}
        {nowOn ? <NowLine scale={nowOn} /> : null}
        {cards.map(({about, top, height, level, left: share, words, fromBefore, goesOn}) => {
          const subject = about.kind === 'entry' ? about.entry : about.task;
          const category = categoryOf(subject.categoryId);
          const look = lookOf(about);
          const title = subject.title || t('time.noName');
          const length = formatDuration(about.end - about.start);
          const times = t('time.fromTo', {
            from: clock(about.start),
            to: look === 'running' ? t('time.now') : clock(about.end),
          });
          const cardLeft = left + strip + share * room;
          const cardWidth = width - AIR - (cardLeft - left);
          const right = words.right * room - share * room;
          const money =
            words.right === 1 && besideMoney(top + words.top, words.height) ? (narrow ? GLYPH_ROOM : MARK_ROOM) : 0;
          return (
            <TimelineCard
              key={about.key}
              id={about.key}
              look={look}
              title={title}
              times={times}
              length={length}
              spoken={t(
                look === 'planned'
                  ? 'schedule.plannedSpoken'
                  : look === 'ticked'
                    ? 'schedule.tickedSpoken'
                    : 'schedule.doneSpoken',
                {title, times, length},
              )}
              color={category?.color ?? colors.secondaryText}
              icon={category?.icon || undefined}
              top={top + 1}
              height={height - 2}
              left={cardLeft}
              width={cardWidth}
              raised={level > 0}
              wordsTop={words.top}
              wordsHeight={words.height - 2}
              wordsWidth={Math.min(right, cardWidth) - money}
              fromBefore={fromBefore}
              goesOn={goesOn}
              scale={scale}
              onPress={onOpenThing}
            />
          );
        })}
        {marks.map(mark => {
          const [first] = mark.rows;
          const amount = formatAmount(mark.amount);
          const glyph =
            narrow &&
            cards.some(card => mark.top + MARK / 2 > card.top && mark.top - MARK / 2 < card.top + card.height);
          return (
            <Pressable
              key={mark.key}
              onPress={() => onOpenMoney(mark.key)}
              hitSlop={MARK_SLOP}
              accessibilityRole="button"
              accessibilityLabel={
                mark.rows.length === 1 && first
                  ? t('schedule.moneySpoken', {title: first.title, amount, time: clock(first.at)})
                  : t('schedule.moneySpokenMany', {count: mark.rows.length, amount, time: clock(first?.at ?? 0)})
              }
              testID={`money-${mark.key}`}
              style={({pressed}) => [
                styles.mark,
                {
                  top: mark.top - MARK / 2,
                  right: AIR + 4,
                  backgroundColor: colors.accentSoft,
                },
                pressed && styles.pressed,
              ]}>
              {glyph ? (
                <Icon name="wallet" size={12} color={colors.onAccentSoft} />
              ) : (
                <PrimaryText
                  token="micro"
                  weight="semibold"
                  variant="number"
                  color={colors.onAccentSoft}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}>
                  {amount}
                </PrimaryText>
              )}
            </Pressable>
          );
        })}
      </>
    );
  },
);

const styles = StyleSheet.create({
  mark: {
    position: 'absolute',
    minHeight: MARK,
    paddingHorizontal: 6,
    borderRadius: RADIUS.full,
    justifyContent: 'center',
    maxWidth: 110,
  },
  pressed: {opacity: 0.7},
});
