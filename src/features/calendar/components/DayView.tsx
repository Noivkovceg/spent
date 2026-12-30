import React, {useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View, type ScrollViewProps} from 'react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';
import {calendarDay, type CalendarRows} from '../../../domain/calendarDay';
import type {DiaryEntry} from '../../../domain/diary';
import {MINUTE_MS, daySpan, type TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {logRejection} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import {useAddMenu, type TappedSide} from '../hooks/useAddMenu';
import {useCalendarActions} from '../hooks/useCalendarActions';
import {useFreeTimeIdea} from '../hooks/useFreeTimeIdea';
import {DayStrip} from './DayStrip';
import {DayTimeline} from './DayTimeline';
import {IdeaCard} from './IdeaCard';
import {SpanHead} from './SpanHead';

interface DayViewProps {
  day: IsoDay;
  today: IsoDay;
  rows: CalendarRows | null;
  /** Kept by the page: the choice outlives a step to another day. */
  compare: boolean;
  onCompare: (compare: boolean) => void;
  /** Another number each time the hour it is now is asked for. */
  toNow: number;
  onScroll: ScrollViewProps['onScroll'];
  scrollEventThrottle: number;
}

/** One day: what it came to, the tasks of no time, and the time line. */
export const DayView: React.FC<DayViewProps> = ({
  day,
  today,
  rows,
  compare,
  onCompare,
  toNow,
  onScroll,
  scrollEventThrottle,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const {tick, planIdea, startIdea} = useCalendarActions();
  const running = rows?.entries.some(entry => entry.endAt === null) ?? false;
  const now = useNow(running || day === today ? MINUTE_MS : null);
  // The clock moves nothing but a running timer: without one the day is not worked out again.
  const until = running ? now : 0;
  const picture = useMemo(() => (rows ? calendarDay(rows, day, until || Date.now()) : null), [rows, day, until]);
  const [picked, setPicked] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState<readonly IsoDay[]>([]);
  const idea = useFreeTimeIdea(picture, day, today, now, compare || dismissed.includes(day));

  // What is drawn now, for the handlers: they stay the same while a timer runs, and the cards with them.
  const shown = useRef(picture);
  shown.current = picture;

  const openThing = useCallback((key: string) => {
    const [kind, id = ''] = key.split(' ');
    if (kind === 'entry') {
      navigate('TimeEntryScreen', {entryId: id});
    } else {
      navigate('TaskScreen', {taskId: id});
    }
  }, []);
  const openBlock = useCallback((key: string) => {
    const block = [...(shown.current?.blocks ?? []), ...(shown.current?.usual ?? [])].find(one => one.key === key);
    if (block) {
      navigate('BlockScreen', {
        day: block.day,
        blockId: block.blockId ?? undefined,
        ruleId: block.ruleId ?? undefined,
      });
    }
  }, []);
  const openMoney = useCallback(
    (key: string) => {
      const ids = key.split(' ');
      const paid = (shown.current?.payments ?? []).filter(payment => ids.includes(payment.id));
      const [first] = paid;
      if (paid.length === 1 && first) {
        navigate('UpdateTransactionScreen', {expenseId: first.id});
        return;
      }
      logRejection(
        SheetManager.show('row-actions-sheet', {
          payload: {
            title: t('schedule.paidThen'),
            extraActions: paid.map(({id, title, amount}) => ({
              name: id,
              label: `${title} · ${formatAmount(amount)}`,
              icon: 'wallet' as const,
              onPress: () => navigate('UpdateTransactionScreen', {expenseId: id}),
            })),
          },
        }),
      );
    },
    [t, formatAmount],
  );
  const openTask = useCallback((task: TaskData) => navigate('TaskScreen', {taskId: task.id}), []);
  const openDiary = useCallback((entry: DiaryEntry) => navigate('DiaryEntryScreen', {entryId: entry.id}), []);
  const tickTask = useCallback((task: TaskData) => logRejection(tick(task)), [tick]);

  const openAddMenu = useAddMenu(day);
  const addAt = useCallback(
    (moment: number, side: TappedSide) => {
      setPicked(side === null ? moment : null);
      logRejection(openAddMenu({moment, side, picture: shown.current}).finally(() => setPicked(null)));
    },
    [openAddMenu],
  );

  const hasPlan = picture !== null && (picture.usual.length > 0 || picture.plans.length > 0);
  // Tomorrow has only a plan: there is nothing yet to compare it with.
  const comparable = hasPlan && daySpan(day).start <= Date.now();
  const comparing = compare && comparable;

  return (
    <>
      <SpanHead
        title={formatDisplayDate(day, 'weekdayLong')}
        ms={picture?.timedMs ?? 0}
        spent={picture?.spent ?? 0}
        unplanned={!comparable && rows !== null && rows.rules.length === 0}>
        {comparable ? (
          <Pill
            tone={comparing ? 'primary' : 'quiet'}
            icon={comparing ? 'x' : undefined}
            label={comparing ? t('schedule.stopComparing') : t('schedule.compare')}
            onPress={() => onCompare(!comparing)}
            testID="compare"
          />
        ) : null}
      </SpanHead>
      {picture ? (
        <DayStrip
          tasks={picture.untimed}
          timeless={picture.timeless}
          diary={picture.diary}
          onOpenTask={openTask}
          onTick={tickTask}
          onOpenMoney={() => navigate('EverydayTransactionScreen', {isDate: day})}
          onOpenDiary={openDiary}
        />
      ) : null}
      {comparing ? (
        <View style={styles.columns}>
          <PrimaryText token="meta" weight="semibold" color={colors.secondaryText} style={styles.column}>
            {t('schedule.plan')}
          </PrimaryText>
          <PrimaryText token="meta" weight="semibold" color={colors.secondaryText} style={styles.column}>
            {t('schedule.happened')}
          </PrimaryText>
        </View>
      ) : null}
      {picture ? (
        <DayTimeline
          // A page of its own for each day: it opens where that day begins.
          key={day}
          picture={picture}
          compare={comparing}
          picked={picked}
          toNow={toNow}
          onEmpty={addAt}
          onOpenThing={openThing}
          onOpenBlock={openBlock}
          onOpenMoney={openMoney}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          idea={
            idea && !comparing
              ? {
                  at: idea.at,
                  until: idea.until,
                  node: (
                    <IdeaCard
                      placed={idea}
                      begun={idea.at <= now + 5 * MINUTE_MS}
                      onPlan={() => logRejection(planIdea(idea.idea, day, idea.at))}
                      onStart={() => logRejection(startIdea(idea.idea))}
                      onDismiss={() => setDismissed(days => [...days, day])}
                    />
                  ),
                }
              : null
          }
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  columns: {flexDirection: 'row', marginLeft: 46, marginRight: 10, gap: 8, marginBottom: SPACE.xs},
  column: {flex: 1},
});
