import React, {useCallback, useEffect, useState, type ReactNode} from 'react';
import {ScrollView, StyleSheet, TouchableOpacity, View, type ScrollViewInstance} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {PeriodTitle} from '../../../../ui/molecules/PeriodTitle';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {Icon} from '../../../../ui/atoms/Icons';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {MonthCalendarHeatmap} from '../../components/MonthCalendarHeatmap';
import {CategoryDonut} from '../../components/CategoryDonut';
import {MoneyInStrip} from '../../components/MoneyInStrip';
import {PaceChart} from '../../components/PaceChart';
import {PaidForList} from '../../components/PaidForList';
import {PaymentList} from '../../components/PaymentList';
import {WhenPaid} from '../../components/WhenPaid';
import {useChangeWords} from '../../hooks/useChangeWords';
import {useMoneyReport} from '../../hooks/useMoneyReport';
import {NumberTiles} from '../../../../ui/molecules/NumberTiles';
import type {InShortPart} from '../../../../ui/inShort';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import type {PaidFor} from '../../../../domain/moneyReport';
import {useReports} from './useReports';
import {usePeriodArticulation} from '../../../../ui/hooks/usePeriodArticulation';
import type {Figure} from '../../../../domain/figures';
import {whenKey, type When} from '../../../../domain/when';
import {useMonthStartDay} from '../../../../ui/hooks/useMonthStartDay';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {lastDayOf, monthsBefore, periodKeyOf, type Period} from '../../../../domain/period';
import type {IsoDay} from '../../../../domain/types';
import type {TabParamList} from '../../../../navigation/types';
import {useMonthPdf} from '../../hooks/useMonthPdf';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {EmptyState} from '../../../../ui/atoms/EmptyState';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatSpend} from '../../../../ui/hooks/useFormatSpend';
import {amountPerDay} from '../../../../domain/money';
import {getCurrencyDecimals} from '../../../../platform/currencyLocale';
import {SheetManager} from 'react-native-actions-sheet';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {BudgetMeter} from '../../../../ui/molecules/BudgetMeter';
import {gs, SPACE, TABS_GAP} from '../../../../ui/globalStyles';
import {ProSlot} from '../../../../ui/atoms/ProSlot';
import {SegmentedControl} from '../../../../ui/molecules/SegmentedControl';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {useThisMonth} from '../../../../ui/hooks/useThisMonth';
import {useProFeature} from '../../../../ui/hooks/useProFeature';
import {navigate} from '../../../../platform/navigationUtils';
import {useBottomBarSpace} from '../../../../ui/context/BottomBarContext';
import {useBudgetScopes} from '../../../../ui/hooks/useBudgetScopes';
import {DataErrorBanner} from '../../../../ui/atoms/DataErrorBanner';
import {useDataError} from '../../../../ui/hooks/useDataError';
import {logRejection} from '../../../../platform/errorLog';
import type {PeriodArticulation} from '../../../../data/services/netWorthService';
import {gapsAreNil} from '../../../../domain/positions';

/** The meter's bills link: the list of what is coming up. */
const openComingUp = () => navigate('RecurringScreen');

/** Whether a period moved net worth other than through Kept: then the card shows even with no money in. */
const hasGaps = (change: PeriodArticulation | null): boolean => change !== null && !gapsAreNil(change);

/** Thunk domains Reports loads from. */
const REPORTS_DOMAINS = ['expense', 'budget', 'user'];

interface ReportsScreenProps {
  /**
   * Pro: Trends' body, Reports' second tab (RP7). It is a Pro module, which only
   * ProStack may import (law L8), so HomeStack hands it over, and only with Pro.
   */
  trendsBody?: React.ComponentType<{renderHeader: (share: ReactNode) => ReactNode}>;
  /** Where the time went: the time feature's own body, handed over because no feature imports another. */
  timeBody: React.ComponentType<{renderHeader: (share: ReactNode) => ReactNode; asked?: {week: IsoDay}}>;
  /** Screen time: the time feature's too. Left out where the phone cannot be asked for it. */
  phoneBody?: React.ComponentType<{renderHeader: (share: ReactNode) => ReactNode}>;
  /** The way to the month's review, on Money: the review feature's own. */
  review?: React.ComponentType<{period: Period}>;
  /** What stood out in the month, in a few sentences: the review feature's too. */
  inShort?: React.ComponentType<InShortPart>;
  /** Another page (Today) asked for a week on Time, or for Phone: the route's params, new each time it does. */
  params?: TabParamList['ReportsScreen'];
}

/** The bodies of this one screen, under one bar. */
type ReportView = 'money' | 'time' | 'phone' | 'trends';

/** The page another one asked for. */
const viewAsked = (params: NonNullable<TabParamList['ReportsScreen']>): ReportView =>
  'week' in params ? 'time' : params.view;

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  trendsBody: Trends,
  timeBody: Time,
  phoneBody: Phone,
  review: Review,
  inShort: InShort,
  params,
}) => {
  // A failed load is not "no insights yet": the banner says so.
  const dataError = useDataError(REPORTS_DOMAINS);
  const {colors, month, totals, budget, chart, currency} = useReports();
  const {periods, report} = useMoneyReport(month.yearMonth);
  const changeWords = useChangeWords();
  const {yearMonth} = month;
  const openCategory = useCallback(
    (categoryId: string) => navigate('MoneyDetailScreen', {of: 'category', key: categoryId, yearMonth}),
    [yearMonth],
  );
  const openAll = useCallback(
    (when?: When) =>
      navigate('MoneyDetailScreen', {of: 'all', key: '', yearMonth, ...(when ? {when: whenKey(when)} : {})}),
    [yearMonth],
  );
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const openFigure = useCallback(
    (figure: Figure) =>
      navigate('FigureScreen', {
        figure,
        length: 'month',
        back: monthsBefore(yearMonth, periodKeyOf(today, monthStartDay)),
      }),
    [yearMonth, today, monthStartDay],
  );
  const openThing = useCallback(
    ({name}: PaidFor) => navigate('MoneyDetailScreen', {of: 'thing', key: name, yearMonth}),
    [yearMonth],
  );
  // Pro: the month's whole sum (thesis S4, S6). Null without Pro, and nothing is read.
  const change = usePeriodArticulation(month.period.start, lastDayOf(month.period));
  // Pro (P12): this month as a PDF, built from the rows on screen at the tap.
  const rangeOn = useProFeature('monthStart');
  const monthPdf = useMonthPdf({
    yearMonth: month.yearMonth,
    period: month.period,
    received: totals.received,
    // The meter's own figures, so the PDF's budget line is the screen's (bills held back included).
    budget: budget.status ?? null,
  });
  const {t} = useTranslation();
  const barSpace = useBottomBarSpace();
  const formatAmount = useFormatAmount();
  // A month whose refunds outweigh its spending reads as money back, as Home's days do (F60, C18).
  const formatSpend = useFormatSpend();
  // Money, Time, Phone and Trends are bodies of this one screen under one bar (RP7).
  const trendsOn = useProFeature('trends') && Trends !== undefined;
  const [view, setView] = useState<ReportView>(params ? viewAsked(params) : 'money');
  // Until a tab is picked here: coming back to Time by hand opens this week again.
  const [asked, setAsked] = useState(params);
  useEffect(() => {
    if (params) {
      setView(viewAsked(params));
      setAsked(params);
    }
  }, [params]);
  const pickView = useCallback((next: ReportView) => {
    setView(next);
    setAsked(undefined);
  }, []);
  const showing = (view === 'trends' && !trendsOn) || (view === 'phone' && !Phone) ? 'money' : view;
  // One figure for the headline and the money-in card (RP1): with Pro both read the month's whole sum.
  const spent = change?.spent ?? totals.spent;
  // NEW-10: the money-in card is shown, and filled, from the same read as its figures.
  const received = change?.received ?? totals.received;

  // Overall first, then every active category: the sheet lets the user pick
  // which one they are budgeting (per-category budgets, three independent asks).
  const budgetScopes = useBudgetScopes(month.yearMonth);
  const {save: saveBudget, remove: removeBudget} = budget;
  const {select: selectMonth} = month;

  const openBudgetSheet = useCallback(
    (initialCategoryId = '') => {
      void SheetManager.show('budget-sheet', {
        payload: {
          currencySymbol: currency.symbol,
          currencyCode: currency.code,
          monthLabel: month.label,
          scopes: budgetScopes,
          initialCategoryId,
          onSave: (amount: number, everyMonth: boolean, categoryId?: string) =>
            logRejection(saveBudget(amount, everyMonth, categoryId)),
          onRemove: (isRecurring: boolean, categoryId?: string) => logRejection(removeBudget(isRecurring, categoryId)),
        },
      });
    },
    [currency.symbol, currency.code, month.label, budgetScopes, saveBudget, removeBudget],
  );

  const goToThisMonth = useThisMonth(selectMonth);
  // The other bodies answer their tab themselves.
  const again = useTabAgain<ScrollViewInstance>(showing === 'money' ? goToThisMonth : undefined);
  const openMonthPicker = useCallback(() => {
    void SheetManager.show('month-year-picker-sheet', {
      payload: {
        selectedMonth: month.index,
        selectedYear: month.year,
        availableYears: month.availableYears,
        onSelect: (monthIdx: number, year: number) => {
          selectMonth(monthIdx, year);
        },
        // Pro: any two days is one more choice of period, so it lives with the others.
        ...(rangeOn ? {onCustomRange: () => navigate('RangeReportScreen')} : {}),
      },
    });
  }, [month.index, month.year, month.availableYears, selectMonth, rangeOn]);

  // Pinned: the bar and the switch, nothing else (RP2, P4-H10).
  const bar = (share: ReactNode) => (
    <>
      <AppBar variant="tab" title={t('reports.title')} actions={[share]} />
      <SegmentedControl<ReportView>
        semantics="tabs"
        options={[
          {key: 'money', label: t('reports.tabMoney')},
          {key: 'time', label: t('reports.tabTime')},
          ...(Phone ? [{key: 'phone' as const, label: t('reports.tabPhone')}] : []),
          ...(trendsOn ? [{key: 'trends' as const, label: t('reports.tabTrends')}] : []),
        ]}
        value={showing}
        onChange={pickView}
      />
    </>
  );

  if (showing !== 'money') {
    return (
      <PrimaryView colors={colors} useBottomPadding={false}>
        {showing === 'time' ? (
          <Time renderHeader={bar} asked={asked && 'week' in asked ? asked : undefined} />
        ) : showing === 'phone' ? (
          Phone && <Phone renderHeader={bar} />
        ) : (
          Trends && <Trends renderHeader={bar} />
        )}
      </PrimaryView>
    );
  }

  // Pro (P12): this month as a PDF, the bar's one action (PD1). N164: a month with no spending
  // and no money in has nothing to share, so the button is disabled (and drawn so).
  const share = (
    <ProSlot feature="reports">
      <IconButton
        icon="share-2"
        onPress={() => logRejection(monthPdf.sharePdf())}
        disabled={chart.rows.length === 0 && totals.received === 0}
        busy={monthPdf.sharing}
        accessibilityLabel={t('reports.sharePdf')}
      />
    </ProSlot>
  );

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <TurnPages at={month.yearMonth} onTurn={month.shift} canGoForward={month.canGoForward} head={bar(share)}>
        <ScrollView
          ref={again.scroller}
          onScroll={again.onScroll}
          scrollEventThrottle={16}
          testID="reports-scroll"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, {paddingBottom: barSpace + SPACE.xl}]}>
          <DataErrorBanner domains={REPORTS_DOMAINS} />
          {/* P4-H7: the month as Home and Trends name it, at 17; it scrolls with the rest (RP2). */}
          <PeriodTitle
            period={month.title}
            size="bar"
            onShift={month.shift}
            canGoForward={month.canGoForward}
            onOpenPicker={openMonthPicker}
            testID="reports-period"
          />
          {/* RP1, D-O: "Spent in <Month>", the figure, and the rate a day as its companion (thesis S3). */}
          {/* Owner walk 2026-12-12: the meter is the summary's slot, as on Home, so the figure, the bar and
              its today line keep Home's rhythm. The budget's own row, which edits it, follows the meter. */}
          <HeroCard
            testID="reports-summary"
            onPress={() => openAll()}
            label={t('reports.spentIn', {month: month.title.shown})}
            figure={formatSpend(spent).text}
            note={t('reports.perDay', {
              // Divided in money units, half up at the currency's decimals (F90): a float divide printed 386.66.
              amount: formatSpend(amountPerDay(spent, month.daysSoFar, getCurrencyDecimals(currency.code))).text,
            })}>
            {report && report.spentBefore !== null && report.count > 0 ? (
              <PrimaryText token="meta" color={colors.onHeroQuiet}>
                {changeWords(report.spent - report.spentBefore, periods)}
              </PrimaryText>
            ) : null}
          </HeroCard>
          <NumberTiles
            testID="reports-tiles"
            tiles={
              report && report.count > 0
                ? [
                    {
                      label: t('moneyReport.payments'),
                      figure: String(report.count),
                      onPress: () => openFigure('payments'),
                    },
                    ...(report.usual === null
                      ? []
                      : [
                          {
                            label: t('moneyReport.usual'),
                            figure: formatAmount(report.usual),
                            onPress: () => openFigure('usual'),
                          },
                        ]),
                    {
                      label: t('moneyReport.emptyDays'),
                      figure: String(report.emptyDays),
                      onPress: () => openFigure('emptyDays'),
                    },
                  ]
                : []
            }
          />
          <View testID="reports-budget" style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
            {budget.status ? (
              <>
                {/* The same meter as Home (approved A5; round two item 2): one budget, one look. */}
                <BudgetMeter status={budget.status} isCurrentMonth={month.isCurrent} onBillsPress={openComingUp} />
                <SectionHeader
                  title={t('settings.budget')}
                  trailing={formatAmount(budget.status.amount)}
                  onPress={() => openBudgetSheet()}
                  accessibilityLabel={t('reports.editBudget', {amount: formatAmount(budget.status.amount)})}
                  testID="reports-edit-budget"
                />
              </>
            ) : (
              <TouchableOpacity
                onPress={() => openBudgetSheet()}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('reports.setBudget')}
                style={[gs.rowCenter, gs.gap8, gs.minH48]}>
                <Icon name="target" size={18} color={colors.accent} />
                <PrimaryText weight="medium" color={colors.accent} style={gs.flex1}>
                  {t('reports.setBudget')}
                </PrimaryText>
              </TouchableOpacity>
            )}
          </View>

          {/* From the whole to the parts: what it is made of, when it went, and the payments themselves. */}
          {chart.rows.length === 0 ? (
            dataError ? null : (
              <EmptyState colors={colors} type={'Insights'} style={gs.mt20} />
            )
          ) : (
            <>
              {InShort ? <InShort area="money" period={month.period} yearMonth={month.yearMonth} /> : null}
              {report ? (
                <PaceChart
                  pace={report.pace}
                  period={month.period}
                  name={month.title.shown}
                  nameBefore={monthTitleOf(periods.wholeBefore).shown}
                  budget={budget.status?.amount ?? null}
                />
              ) : null}
              <SectionHeader title={t('reports.byCategory')} />
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <CategoryDonut
                  transactions={chart.rows}
                  categoryBudgets={budget.byCategory}
                  before={report?.categoriesBefore}
                  onOpenCategory={openCategory}
                />
              </View>
              {report ? (
                <PaidForList title={t('moneyReport.paidMost')} things={report.things} onOpen={openThing} />
              ) : null}
              <SectionHeader title={t('reports.byDay')} />
              <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
                <MonthCalendarHeatmap
                  transactions={chart.rows}
                  period={month.period}
                  dayNames={chart.dayNames}
                  weekStart={chart.weekStart}
                />
              </View>
              {report ? (
                <>
                  <WhenPaid
                    weekdays={report.weekdays}
                    hours={report.hours}
                    onOpen={openAll}
                    note={t(report.hasBills ? 'moneyReport.aWeekdayNoBills' : 'moneyReport.aWeekday')}
                  />
                  <PaymentList title={t('moneyReport.largest')} payments={report.largest} />
                </>
              ) : null}
            </>
          )}
          {/* Money in: only when the month has income or refunds. Donut and heatmap stay spending. */}
          {received > 0 || totals.refunded > 0 || hasGaps(change) ? (
            <View style={styles.moneyIn}>
              <MoneyInStrip
                colors={colors}
                // With Pro, one read gives every figure of the card, so its lines always add up.
                received={received}
                spent={spent}
                refunded={totals.refunded}
                gaps={change}
                onOpen={what => (what === 'spent' ? openAll() : openFigure('received'))}
              />
            </View>
          ) : null}
          {Review ? <Review period={month.period} /> : null}
        </ScrollView>
      </TurnPages>
      <BackToNow away={!month.isCurrent} label={t('common.thisMonth')} onPress={goToThisMonth} />
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  // TABS_GAP: the content starts the one gap under the Month/Trends row, as Trends' does.
  scroll: {paddingTop: TABS_GAP},
  card: {padding: SPACE.lg, marginBottom: SPACE.md},
  moneyIn: {marginTop: SPACE.lg},
});
