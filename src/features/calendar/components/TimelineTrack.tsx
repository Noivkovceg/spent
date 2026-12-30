import React from 'react';
import type {SharedValue} from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {CalendarThing} from '../../../domain/calendarDay';
import type {TimeScale} from '../../../domain/dayLayout';
import type {TrackLayout} from '../hooks/useDayLayout';
import {AIR} from '../timelineLook';
import {BlockBand} from './BlockBand';
import {NowLine} from './NowLine';
import {TimelineCard, type CardLook} from './TimelineCard';

interface TimelineTrackProps extends TrackLayout {
  left: number;
  width: number;
  /** How wide the strip with the blocks' names is. */
  lane: number;
  scale: number;
  scrolled: SharedValue<number>;
  /** Given on the side of what was done: now is drawn across it, under its cards. */
  nowOn?: TimeScale;
  onOpenThing: (key: string) => void;
  onOpenBlock: (key: string) => void;
}

const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');

const lookOf = (thing: CalendarThing): CardLook =>
  thing.kind === 'entry'
    ? thing.entry.endAt === null
      ? 'running'
      : 'done'
    : thing.task.doneAt === null
      ? 'planned'
      : 'ticked';

/** One side of the time line: the strip of its time blocks, and beside it the cards. */
export const TimelineTrack: React.FC<TimelineTrackProps> = React.memo(
  ({bands, cards, left, width, lane, scale, scrolled, nowOn, onOpenThing, onOpenBlock}) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const categoryOf = useTimeCategories();
    const formatDuration = useFormatDuration();
    // With no block all day the cards take the strip's room as well.
    const strip = bands.length > 0 ? lane + AIR : 0;
    const room = width - strip;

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
            lane={lane}
            fromBefore={fromBefore}
            goesOn={goesOn}
            scale={scale}
            scrolled={scrolled}
            onPress={onOpenBlock}
          />
        ))}
        {nowOn ? <NowLine scale={nowOn} /> : null}
        {cards.map(({about, top, height, left: from, width: share, fromBefore, goesOn}) => {
          const subject = about.kind === 'entry' ? about.entry : about.task;
          const category = categoryOf(subject.categoryId);
          const look = lookOf(about);
          const title = subject.title || t('time.noName');
          const length = formatDuration(about.end - about.start);
          const times = t('time.fromTo', {
            from: clock(about.start),
            to: look === 'running' ? t('time.now') : clock(about.end),
          });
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
              left={left + strip + from * room}
              width={share * room - (from + share < 0.999 ? CARD_GAP : 0)}
              fromBefore={fromBefore}
              goesOn={goesOn}
              scale={scale}
              onPress={onOpenThing}
            />
          );
        })}
      </>
    );
  },
);

/** Between two cards that stand side by side. */
const CARD_GAP = 3;
