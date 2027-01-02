import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {toDayKey} from '../../../../domain/dates';
import {periodFor} from '../../../../domain/period';
import type {YearHabit, YearReview} from '../../../../domain/yearReview';
import type {HomeStackParamList} from '../../../../navigation/types';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {formatPercent} from '../../../../platform/numberFormat';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {useMonthStartDay} from '../../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {PeriodTitle} from '../../../../ui/molecules/PeriodTitle';
import {Row} from '../../../../ui/molecules/Row';
import {ShareRow} from '../../../../ui/molecules/ShareRow';
import {useSay} from '../../hooks/useSay';
import {useYearReview} from '../../hooks/useYearReview';

/** A change smaller than a minute is none. */
const MINUTE_MS = 60_000;

/** What is behind a month of the year: its own review. */
const openMonth = (month: string) => () => navigate('MonthReviewScreen', {month});

const useMonthName = (): ((key: string) => string) => {
  const monthStartDay = useMonthStartDay();
  return key => monthTitleOf(periodFor(key, monthStartDay)).name;
};

interface PartProps<Key extends 'money' | 'time' | 'phone'> {
  of: NonNullable<YearReview[Key]>;
  /** The year is not over: last year is then taken only up to the same day. */
  running: boolean;
}

/** "1 200 more than in the year before", or what fits a year still running. */
const useCompared = (running: boolean) => {
  const {t} = useTranslation();
  return (here: number, before: number | null, write: (value: number) => string, least = 0): string | undefined => {
    if (before === null) {
      return undefined;
    }
    const amount = write(Math.abs(here - before));
    return Math.abs(here - before) <= least
      ? t(running ? 'yearReview.sameSoFar' : 'yearReview.same')
      : here > before
        ? t(running ? 'yearReview.moreSoFar' : 'yearReview.more', {amount})
        : t(running ? 'yearReview.lessSoFar' : 'yearReview.less', {amount});
  };
};

const Money: React.FC<PartProps<'money'>> = ({of: money, running}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const monthName = useMonthName();
  const compared = useCompared(running);
  const widest = money.categories[0]?.spent ?? 1;
  return (
    <>
      <HeroCard
        testID="year-money"
        label={t('review.spent')}
        figure={say.amount(money.spent)}
        note={compared(money.spent, money.spentBefore, say.amount)}>
        {money.received > 0 ? (
          <PrimaryText token="meta" color={colors.onHeroQuiet}>
            {t('yearReview.cameIn', {amount: say.amount(money.received)})}
          </PrimaryText>
        ) : null}
      </HeroCard>
      <ListSection title={t('yearReview.whereItWent')}>
        {money.categories.map(({id, spent}, index) => {
          const category = categoryOf(id);
          return (
            <ShareRow
              key={id}
              index={index}
              icon={category?.icon || 'shapes'}
              color={category?.color ?? colors.secondaryText}
              title={say.category(id)}
              figure={say.amount(spent)}
              share={spent / widest}
            />
          );
        })}
      </ListSection>
      <ListSection title={t('yearReview.changedMost')}>
        {money.changed.map(({id, spent, before}) => {
          const category = categoryOf(id);
          return (
            <Row
              key={id}
              dynamicIcon={category?.icon || 'shapes'}
              tint={category?.color ?? colors.secondaryText}
              title={say.category(id)}
              subtitle={compared(spent, before, say.amount)}
              subtitleWraps
              amount={say.amount(spent)}
              testID={`changed-${id}`}
            />
          );
        })}
      </ListSection>
      <ListSection title={t('yearReview.moneyMoments')}>
        {money.most ? (
          <Row
            icon="trending-up"
            title={t('yearReview.mostIn', {month: monthName(money.most.key)})}
            amount={say.amount(money.most.figure)}
            onPress={openMonth(money.most.key)}
            testID="month-most"
          />
        ) : null}
        {money.least ? (
          <Row
            icon="trending-down"
            title={t('yearReview.leastIn', {month: monthName(money.least.key)})}
            amount={say.amount(money.least.figure)}
            onPress={openMonth(money.least.key)}
            testID="month-least"
          />
        ) : null}
        {money.largest ? (
          <Row
            icon="receipt"
            title={t('yearReview.largest')}
            subtitle={t('yearReview.largestWhat', {
              title: money.largest.title,
              day: formatDisplayDate(toDayKey(money.largest.date), 'dayMonth'),
            })}
            subtitleWraps
            amount={say.amount(money.largest.amount)}
            onPress={() => navigate('UpdateTransactionScreen', {expenseId: money.largest?.id ?? ''})}
            testID="largest"
          />
        ) : null}
        {money.often ? (
          <Row
            icon="refresh-cw"
            title={t('yearReview.often', {title: money.often.title})}
            subtitle={t('yearReview.times', {count: money.often.count})}
            amount={say.amount(money.often.spent)}
          />
        ) : null}
      </ListSection>
    </>
  );
};

const Time: React.FC<PartProps<'time'>> = ({of: time, running}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const monthName = useMonthName();
  const compared = useCompared(running);
  const longest = time.activities[0]?.ms ?? 1;
  return (
    <>
      <ListSection title={t('review.timeRecorded')}>
        <Row
          icon="timer"
          title={say.length(time.ms)}
          subtitle={compared(time.ms, time.msBefore, say.length, MINUTE_MS)}
          subtitleWraps
          testID="year-time"
        />
        {time.most ? (
          <Row
            icon="trending-up"
            title={t('yearReview.timeMostIn', {month: monthName(time.most.key)})}
            value={say.length(time.most.figure)}
            onPress={openMonth(time.most.key)}
          />
        ) : null}
      </ListSection>
      <ListSection title={t('yearReview.whatTookTime')}>
        {time.activities.map(({title, categoryId, ms}, index) => {
          const category = categoryOf(categoryId);
          return (
            <ShareRow
              key={title}
              index={index}
              icon={category?.icon || undefined}
              color={category?.color ?? colors.secondaryText}
              title={title}
              figure={say.length(ms)}
              share={ms / longest}
            />
          );
        })}
      </ListSection>
    </>
  );
};

const Habits: React.FC<{habits: readonly YearHabit[]}> = ({habits}) => {
  const {t} = useTranslation();
  return (
    <ListSection title={t('yearReview.habits')}>
      {habits.map(({id, title, icon, color, percent, before, run, givenUp}, index) => (
        <ShareRow
          key={id}
          index={index}
          icon={icon || 'repeat'}
          color={color}
          title={title}
          figure={formatPercent(percent)}
          share={percent / 100}
          note={[
            ...(run ? [t('yearReview.run', {count: run.length})] : []),
            ...(before === null ? [] : [t('yearReview.habitBefore', {percent: formatPercent(before)})]),
            ...(givenUp ? [t('yearReview.givenUp', {day: formatDisplayDate(givenUp, 'dayMonth')})] : []),
          ].join(' · ')}
          onPress={() => navigate('HabitScreen', {habitId: id})}
        />
      ))}
    </ListSection>
  );
};

const Phone: React.FC<PartProps<'phone'>> = ({of: phone, running}) => {
  const {t} = useTranslation();
  const say = useSay();
  const compared = useCompared(running);
  return (
    <ListSection title={t('screenTime.title')}>
      <Row
        icon="smartphone"
        title={t('timeReport.perDay', {length: say.length(phone.perDayMs)})}
        subtitle={compared(phone.perDayMs, phone.beforePerDayMs, say.length, MINUTE_MS)}
        subtitleWraps
        testID="year-phone"
      />
      {phone.app ? (
        <Row icon="star" title={t('yearReview.topApp', {app: phone.app.name})} value={say.length(phone.app.ms)} />
      ) : null}
    </ListSection>
  );
};

/** A whole year on one page: where the money and the time went, what changed, and which habits lasted. */
export const YearReviewScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const params = useRoute<RouteProp<HomeStackParamList, 'YearReviewScreen'>>().params;
  const {year, running, review, canGoForward, shift} = useYearReview(params?.year);
  const name = String(year);
  const empty = review && !review.money && !review.time && !review.phone && review.habits.length === 0;
  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={t('yearReview.title')} onBack={goBack} />
      <ScrollView testID="year-review" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        <PeriodTitle
          period={{label: name, name, shortLabel: name, isCurrentYear: true}}
          size="bar"
          suffix={running ? t('trends.soFar') : undefined}
          onShift={shift}
          years
          canGoForward={canGoForward}
        />
        {review?.money ? <Money of={review.money} running={running} /> : null}
        {review?.time ? <Time of={review.time} running={running} /> : null}
        {review && review.habits.length > 0 ? <Habits habits={review.habits} /> : null}
        {review?.phone ? <Phone of={review.phone} running={running} /> : null}
        {empty ? (
          <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            <PrimaryText token="body" color={colors.secondaryText}>
              {t('yearReview.nothing', {year: name})}
            </PrimaryText>
          </View>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({card: {padding: SPACE.lg}});
