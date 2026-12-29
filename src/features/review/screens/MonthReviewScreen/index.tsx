import React, {useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {setMonthGoalDone} from '../../../../data/services/goalService';
import type {GoalNow} from '../../../../domain/goalProgress';
import type {MonthReviewData} from '../../../../domain/goals';
import {goalFrom, isGoalSet, type Finding} from '../../../../domain/monthFindings';
import {periodFor} from '../../../../domain/period';
import {titleKey} from '../../../../domain/titleKey';
import type {HomeStackParamList} from '../../../../navigation/types';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {formatPercent} from '../../../../platform/numberFormat';
import {FormScroll, type FormScrollHandle} from '../../../../ui/atoms/FormScroll';
import {Icon} from '../../../../ui/atoms/Icons';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {PeriodTitle} from '../../../../ui/molecules/PeriodTitle';
import {Row} from '../../../../ui/molecules/Row';
import {useMonthStartDay} from '../../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import {useReportFailure} from '../../../../ui/hooks/useReportFailure';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {FindingCard} from '../../components/FindingCard';
import {GoalRow} from '../../components/GoalRow';
import {OwnWords} from '../../components/OwnWords';
import {StepHeading} from '../../components/StepHeading';
import {SwapCard} from '../../components/SwapCard';
import {comparedIn, findingText, FINDING_ICONS, wordsForGoal} from '../../findingText';
import {useMonthFacts} from '../../hooks/useMonthFacts';
import {useMonthGoals} from '../../hooks/useMonthGoals';
import {useReviewMonth} from '../../hooks/useReviewMonth';
import {useReviewState} from '../../hooks/useReviewState';
import {useReviewWords} from '../../hooks/useReviewWords';
import {useSay} from '../../hooks/useSay';

/** What is read first; the rest is one tap away, so the page never opens as a wall. */
const FINDINGS_SHOWN = 4;

type ReviewMonth = ReturnType<typeof useReviewMonth>;

/** The month's three figures: what was spent on the deep card, the others under it. */
const Figures: React.FC<{totals: NonNullable<ReturnType<typeof useMonthFacts>>['totals']}> = ({totals}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const compared = (here: number, before: number | null, write: (value: number) => string) => {
    if (before === null) {
      return undefined;
    }
    const change = {amount: write(Math.abs(here - before))};
    return here === before
      ? t('review.sameAsBefore')
      : here > before
        ? t('review.moreThanBefore', change)
        : t('review.lessThanBefore', change);
  };
  const [first, ...rest] = [
    ...(totals.spent === null
      ? []
      : [
          {
            label: t('review.spent'),
            figure: say.amount(totals.spent),
            note: compared(totals.spent, totals.spentBefore, say.amount),
          },
        ]),
    ...(totals.ms === null
      ? []
      : [
          {
            label: t('review.timeRecorded'),
            figure: say.length(totals.ms),
            note: compared(totals.ms, totals.msBefore, say.length),
          },
        ]),
    ...(totals.habitPercent === null
      ? []
      : [{label: t('review.habitsKept'), figure: formatPercent(totals.habitPercent), note: undefined}]),
  ];
  if (!first) {
    return null;
  }
  return (
    <HeroCard testID="review-figures" label={first.label} figure={first.figure} note={first.note}>
      {rest.length > 0 ? (
        <View style={styles.figures}>
          {rest.map(({label, figure}) => (
            <View key={label} accessible accessibilityLabel={[label, figure].join(', ')} style={styles.figure}>
              <PrimaryText token="meta" color={colors.onHeroQuiet}>
                {label}
              </PrimaryText>
              <PrimaryText token="barTitle" variant="number" color={colors.onHero}>
                {figure}
              </PrimaryText>
            </View>
          ))}
        </View>
      ) : null}
    </HeroCard>
  );
};

/** What stood out, the most useful first, each with its way to a goal. */
const Findings: React.FC<{findings: readonly Finding[]; at: ReviewMonth; goals: readonly GoalNow[]}> = ({
  findings,
  at,
  goals,
}) => {
  const {t} = useTranslation();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const [allShown, setAllShown] = useState(false);
  const shown = allShown ? findings : findings.slice(0, FINDINGS_SHOWN);
  const set = goals.map(one => one.goal);
  const month = at.nextMonth;

  /** The way to a goal, or whether there is one: nothing for a month that is over. */
  const goalOf = (finding: Finding): {goalSet: boolean; onGoal?: () => void} => {
    if (!at.canPlan) {
      return {goalSet: false};
    }
    const seed = goalFrom(finding);
    if (seed) {
      return {
        goalSet: isGoalSet(seed, set),
        onGoal: () =>
          navigate('MonthGoalScreen', {
            month,
            kind: seed.kind,
            title: seed.title,
            categoryId: seed.categoryId ?? undefined,
            habitId: seed.habitId ?? undefined,
            baseline: seed.baseline,
          }),
      };
    }
    const words = wordsForGoal(finding, say);
    return words === null
      ? {goalSet: false}
      : {
          goalSet: set.some(goal => goal.kind === 'words' && titleKey(goal.title) === titleKey(words)),
          onGoal: () => navigate('MonthGoalScreen', {month, kind: 'words', title: words}),
        };
  };
  /** The records behind it, where a page shows them. */
  const opener = (finding: Finding): (() => void) | undefined => {
    switch (finding.kind) {
      case 'title':
      case 'often':
      case 'category':
      case 'largest':
        return () => navigate('CategoryTransactionScreen', {categoryId: finding.categoryId, yearMonth: at.month});
      case 'activity':
      case 'longest':
        return () =>
          navigate('TimeDetailScreen', {
            of: 'activity',
            key: titleKey(finding.title),
            title: finding.title,
            length: 'month',
            back: at.back,
          });
      case 'timeCategory':
        return () =>
          navigate('TimeDetailScreen', {of: 'category', key: finding.categoryId, length: 'month', back: at.back});
      case 'habit':
        return () => navigate('HabitScreen', {habitId: finding.habitId});
      default:
        return undefined;
    }
  };
  const short = (day: typeof at.period.start) => formatDisplayDate(day, 'monthShort');

  return (
    <>
      {shown.map((finding, index) => {
        const {title, body} = findingText(finding, say);
        const compared = comparedIn(finding);
        const category = 'categoryId' in finding ? categoryOf(finding.categoryId) : undefined;
        return (
          <FindingCard
            key={`${finding.kind} ${title}`}
            title={title}
            body={body}
            category={category}
            icon={FINDING_ICONS[finding.kind]}
            compared={compared && {...compared, hereLabel: short(at.period.start), beforeLabel: short(at.before.start)}}
            {...goalOf(finding)}
            onOpen={opener(finding)}
            testID={`finding-${index}`}
          />
        );
      })}
      {findings.length > shown.length ? (
        <View style={styles.more}>
          <Pill
            tone="quiet"
            icon="chevron-down"
            label={t('review.showMore', {count: findings.length - shown.length})}
            onPress={() => setAllShown(true)}
            testID="more-findings"
          />
        </View>
      ) : null}
    </>
  );
};

/** A month's goals in one card, and the way to another one. */
const GoalList: React.FC<{goals: readonly GoalNow[]; month: string; canChange: boolean}> = ({
  goals,
  month,
  canChange,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const reportFailure = useReportFailure('review.saveFailed');
  return (
    <ListSection>
      {goals.map((now, index) => (
        <GoalRow
          key={now.goal.id}
          now={now}
          say={say}
          category={categoryOf(now.goal.categoryId)}
          index={index}
          onPress={canChange ? () => navigate('MonthGoalScreen', {month, goalId: now.goal.id}) : undefined}
          onTick={() => logRejection(setMonthGoalDone(now.goal.id, now.goal.doneAt === null).catch(reportFailure))}
        />
      ))}
      {canChange ? (
        <Row
          icon="plus"
          tint={colors.accent}
          title={t('review.addGoal')}
          subtitle={goals.length === 0 ? t('review.noGoalsYet') : undefined}
          subtitleWraps
          chevron={false}
          onPress={() => navigate('MonthGoalScreen', {month})}
          testID="add-goal"
        />
      ) : null}
    </ListSection>
  );
};

interface ReviewBodyProps {
  at: ReviewMonth;
  review: MonthReviewData | null;
  finished: readonly string[];
  /** Puts the head of the page back in view. */
  onTop: () => void;
}

/** One month's review; a new one for every month, so its words never land in another's. */
const ReviewBody: React.FC<ReviewBodyProps> = ({at, review, finished, onTop}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const monthStartDay = useMonthStartDay();
  const facts = useMonthFacts(at.month);
  const goalsThen = useMonthGoals(at.month) ?? [];
  const goals = useMonthGoals(at.nextMonth);
  const {words, change, finish} = useReviewWords(at.month, {
    wentWell: review?.wentWell ?? '',
    toChange: review?.toChange ?? '',
  });
  const monthName = monthTitleOf(at.period).shown;
  const nextName = monthTitleOf(at.next).shown;
  const finishedAt = review?.finishedAt ?? null;
  const isFinished = finishedAt !== null;
  const step = (number: number) => (isFinished ? undefined : number);
  const earlier = finished.filter(key => key !== at.month);
  const compares = facts !== null && facts.findings.some(finding => comparedIn(finding) !== null);

  if (facts === null || goals === null) {
    // A local read, done within a frame or two: nothing flashes by.
    return null;
  }

  const nextGoals =
    !at.canPlan && goals.length === 0 ? null : (
      <>
        <StepHeading
          step={step(3)}
          done={goals.length > 0}
          title={t('review.goalsFor', {month: nextName})}
          hint={isFinished ? undefined : t('review.goalsHint')}
        />
        <GoalList goals={goals} month={at.nextMonth} canChange={at.canPlan} />
      </>
    );

  return (
    <>
      {isFinished ? (
        <>
          <View style={[styles.finished, {backgroundColor: colors.accentSoft}]} accessible testID="review-finished">
            <Icon name="circle-check" size={24} color={colors.onAccentSoft} />
            <View style={gs.flex1}>
              <PrimaryText token="body" weight="semibold" color={colors.onAccentSoft}>
                {t('review.finished', {month: monthName})}
              </PrimaryText>
              <PrimaryText token="meta" color={colors.onAccentSoft}>
                {goals.length > 0
                  ? t('review.finishedGoals', {day: formatDisplayDate(new Date(finishedAt), 'dayMonth')})
                  : t('review.finishedNoGoals', {day: formatDisplayDate(new Date(finishedAt), 'dayMonth')})}
              </PrimaryText>
            </View>
          </View>
          {nextGoals}
          <View style={styles.after} />
        </>
      ) : null}

      <Figures totals={facts.totals} />

      {goalsThen.length > 0 ? (
        <>
          <StepHeading title={t('review.goalsFor', {month: monthName})} />
          <GoalList goals={goalsThen} month={at.month} canChange={false} />
        </>
      ) : null}

      <StepHeading
        step={step(1)}
        title={t('review.stoodOut')}
        hint={
          facts.findings.length === 0
            ? undefined
            : compares
              ? t('review.stoodOutHint', {month: monthName})
              : t('review.stoodOutHintAlone', {month: monthName})
        }
      />
      {facts.findings.length === 0 ? (
        <View style={[styles.card, {backgroundColor: colors.containerColor}]}>
          <PrimaryText token="body" color={colors.secondaryText}>
            {t('review.tooLittle', {month: monthName})}
          </PrimaryText>
        </View>
      ) : (
        <Findings findings={facts.findings} at={at} goals={goals} />
      )}
      {at.canPlan ? <SwapCard rows={facts.paid} month={at.nextMonth} goals={goals} /> : null}

      <StepHeading
        step={step(2)}
        done={words.wentWell.trim() !== '' || words.toChange.trim() !== ''}
        title={t('review.ownWords')}
        hint={t('review.ownWordsHint')}
      />
      <OwnWords words={words} onChange={change} />

      {isFinished ? null : (
        <>
          {nextGoals}
          <View style={styles.finish}>
            <PrimaryButton
              colors={colors}
              buttonTitle={t('review.finish')}
              onPress={() =>
                logRejection(
                  finish().then(done => {
                    if (done) {
                      onTop();
                    }
                  }),
                )
              }
            />
          </View>
        </>
      )}

      {earlier.length > 0 ? (
        <ListSection title={t('review.earlier')} style={styles.earlier}>
          {earlier.map(key => {
            const {label} = monthTitleOf(periodFor(key, monthStartDay));
            return (
              <Row
                key={key}
                icon="notebook-pen"
                title={label}
                accessibilityLabel={t('review.openEarlier', {month: label})}
                onPress={() => {
                  at.open(key);
                  onTop();
                }}
                testID={`earlier-${key}`}
              />
            );
          })}
        </ListSection>
      ) : null}
    </>
  );
};

/**
 * A month looked back on, step by step: what stood out in the records, the user's own words, and the
 * goals for the month after. Finished, it opens with those goals; earlier ones can be read again.
 */
export const MonthReviewScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const params = useRoute<RouteProp<HomeStackParamList, 'MonthReviewScreen'>>().params;
  const at = useReviewMonth(params?.month);
  const state = useReviewState(at.month);
  const scroll = useRef<FormScrollHandle>(null);
  const top = useRef<React.ComponentRef<typeof View>>(null);
  const toTop = useCallback(() => scroll.current?.scrollTo(top), []);
  const title = useMemo(() => monthTitleOf(at.period), [at.period]);
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('review.title')} onBack={goBack} />
      <FormScroll ref={scroll}>
        <View ref={top} collapsable={false}>
          <PeriodTitle period={title} size="bar" onShift={at.shift} canGoForward={at.canGoForward} />
        </View>
        {state ? (
          <ReviewBody key={at.month} at={at} review={state.review} finished={state.finished} onTop={toTop} />
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  figures: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.xl, rowGap: SPACE.md},
  figure: {gap: 2, flexShrink: 1},
  card: {borderRadius: RADIUS.card, padding: SPACE.lg},
  finished: {
    flexDirection: 'row',
    gap: SPACE.md,
    borderRadius: RADIUS.card,
    padding: SPACE.lg,
    marginTop: SPACE.xs,
  },
  after: {height: SPACE.xl},
  more: {flexDirection: 'row', marginTop: SPACE.xs, paddingVertical: 6},
  finish: {marginTop: SPACE.xl},
  earlier: {marginTop: SPACE.xl},
});
