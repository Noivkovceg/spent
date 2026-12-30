import React, {useMemo} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {DayBars} from '../../../../ui/molecules/DayBars';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatSpend} from '../../../../ui/hooks/useFormatSpend';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {titleKey} from '../../../../domain/titleKey';
import {readWhen, whenKey} from '../../../../domain/when';
import {useWhenWords} from '../../../../ui/hooks/useWhenWords';
import type {HomeStackParamList} from '../../../../navigation/types';
import {PaidForList} from '../../components/PaidForList';
import {PaymentList} from '../../components/PaymentList';
import {WhenPaid} from '../../components/WhenPaid';
import {useChangeWords} from '../../hooks/useChangeWords';
import {useGoalMonth} from '../../hooks/useGoalMonth';
import {useMoneyDetail} from '../../hooks/useMoneyDetail';

interface MoneyDetailScreenProps {
  /** "Instead of the taxi, the bus": the review feature's own, handed over because no feature imports another. */
  swap?: React.ComponentType<{name: string; yearMonth: string}>;
}

/**
 * What stands behind a figure of the Money page: all of it, a thing paid for ("Taxi"), a category, or a part
 * of the week, over the last months, with one of them looked at closely. A tap on a bar looks at another.
 */
export const MoneyDetailScreen: React.FC<MoneyDetailScreenProps> = ({swap: Swap}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatSpend = useFormatSpend();
  const categoryOf = useTimeCategories();
  const goalMonth = useGoalMonth();
  const changeWords = useChangeWords();
  const {params} = useRoute<RouteProp<HomeStackParamList, 'MoneyDetailScreen'>>();
  const {of, key} = params;
  const isThing = of === 'thing';
  const when = readWhen(params.when);
  const whenWords = useWhenWords();
  const {shown, pick} = useMoneyDetail({of, key}, params.yearMonth, params.when);
  const detail = shown?.detail;
  const name =
    of === 'thing'
      ? key
      : of === 'category'
        ? (categoryOf(key)?.name ?? t('common.unknown'))
        : of === 'all'
          ? t('trends.allCategories')
          : t('timeReport.paidDuring');
  const title =
    when === null ? name : of === 'all' ? whenWords(when) : t('statDetail.narrowed', {name, when: whenWords(when)});

  const bars = useMemo(
    () =>
      (shown?.bars ?? []).map(({yearMonth, period, spent}) => ({
        key: yearMonth,
        label: formatDisplayDate(period.start, 'monthShort'),
        spoken: t('common.fieldValue', {field: monthTitleOf(period).label, value: formatSpend(spent).text}),
        value: Math.max(0, spent),
      })),
    [shown?.bars, t, formatSpend],
  );

  const setGoal = () =>
    navigate(
      'MonthGoalScreen',
      isThing
        ? {month: goalMonth, kind: 'count', title: params.key, baseline: detail?.count ?? 0}
        : {month: goalMonth, kind: 'money', categoryId: params.key, baseline: detail?.spent ?? 0},
    );

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={title} onBack={goBack} />
      <ScrollView testID="money-detail" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        <HeroCard
          testID="money-detail-total"
          label={shown ? t('reports.spentIn', {month: monthTitleOf(shown.month.period).shown}) : ''}
          figure={formatSpend(detail?.spent ?? 0).text}
          note={
            detail && detail.count > 0
              ? [
                  t('timeReport.times', {count: detail.count}),
                  ...(detail.count > 1 && detail.each !== null
                    ? [t('moneyReport.each', {amount: formatAmount(detail.each)})]
                    : []),
                ].join(' · ')
              : undefined
          }>
          {shown && detail && detail.countBefore > 0 ? (
            <PrimaryText token="meta" color={colors.onHeroQuiet}>
              {changeWords(detail.spent - detail.spentBefore, shown.month)}
            </PrimaryText>
          ) : null}
        </HeroCard>

        <SectionHeader title={t('timeReport.lastMonths')} />
        <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
          <DayBars bars={bars} selectedKey={shown?.month.yearMonth ?? null} onSelect={pick} />
          <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt10}>
            {t('timeReport.tapABar')}
          </PrimaryText>
        </View>

        {shown && detail && detail.count > 0 ? (
          <>
            {detail.oneLess === null || when ? null : (
              <View testID="one-less" style={[gs.roundedCard, styles.less, {backgroundColor: colors.accentSoft}]}>
                <PrimaryText token="body" weight="medium" color={colors.onAccentSoft}>
                  {t('moneyReport.oneLess', {amount: formatAmount(Math.round(detail.oneLess))})}
                </PrimaryText>
              </View>
            )}
            <View style={styles.actions}>
              {when === null && (isThing || of === 'category') ? (
                <Pill tone="quiet" icon="target" label={t('screenTime.setGoal')} onPress={setGoal} testID="set-goal" />
              ) : null}
              {when ? (
                <Pill
                  tone="quiet"
                  label={t('statDetail.wholeWeek')}
                  onPress={() => navigate('MoneyDetailScreen', {of, key, yearMonth: shown.month.yearMonth})}
                  testID="open-whole"
                />
              ) : null}
              {of !== 'category' || when ? null : (
                <Pill
                  tone="quiet"
                  label={t('moneyReport.openCategory')}
                  onPress={() =>
                    navigate('CategoryTransactionScreen', {categoryId: params.key, yearMonth: shown.month.yearMonth})
                  }
                  testID="open-category"
                />
              )}
            </View>

            {detail.parts.length > 0 ? (
              <PaidForList
                title={t('timeReport.madeOf')}
                things={detail.parts}
                onOpen={
                  isThing
                    ? undefined
                    : thing =>
                        navigate('MoneyDetailScreen', {of: 'thing', key: thing.name, yearMonth: shown.month.yearMonth})
                }
              />
            ) : null}
            {isThing && Swap && !when ? <Swap name={params.key} yearMonth={shown.month.yearMonth} /> : null}
            {/* A page about one weekday has no bars of weekdays, and one about an hour none of hours. */}
            <WhenPaid
              weekdays={when && when.weekday !== null ? null : detail.weekdays}
              hours={when && when.hour !== null ? null : detail.hours}
              onOpen={next =>
                navigate('MoneyDetailScreen', {
                  of,
                  key,
                  yearMonth: shown.month.yearMonth,
                  when: whenKey({
                    weekday: next.weekday ?? when?.weekday ?? null,
                    hour: next.hour ?? when?.hour ?? null,
                  }),
                })
              }
            />
            {detail.during.length > 0 ? (
              <ListSection title={t('moneyReport.during')}>
                {detail.during.map(({title: thing, count}) => (
                  <Row
                    key={thing}
                    icon="timer"
                    title={thing}
                    amount={t('timeReport.times', {count})}
                    onPress={() =>
                      navigate('MoneyDetailScreen', {
                        of: 'during',
                        key: titleKey(thing),
                        yearMonth: shown.month.yearMonth,
                      })
                    }
                  />
                ))}
              </ListSection>
            ) : null}
            <PaymentList title={t('moneyReport.every')} payments={detail.payments} />
          </>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg},
  less: {padding: SPACE.lg, marginTop: SPACE.md},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.md},
});
