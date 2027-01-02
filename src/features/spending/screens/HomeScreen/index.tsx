import {formatBalance} from '../../../../ui/accountWords';
import React, {useCallback, useMemo} from 'react';
import {AddFab} from '../../../../ui/atoms/AddFab';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {amountsHiddenPreference} from '../../../../platform/hiddenAmounts';
import {navigate} from '../../../../platform/navigationUtils';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {TransactionList, type ListScroller} from '../../components/TransactionList';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {BackToNow} from '../../../../ui/molecules/BackToNow';
import {TurnPages} from '../../../../ui/molecules/TurnPages';
import {useTabAgain} from '../../../../ui/hooks/useTabAgain';
import {useThisMonth} from '../../../../ui/hooks/useThisMonth';
import {PeriodTitle} from '../../../../ui/molecules/PeriodTitle';
import {HeroCard} from '../../../../ui/molecules/HeroCard';
import {ShortcutTiles, type Shortcut} from '../../../../ui/molecules/ShortcutTiles';
import {useProFeature} from '../../../../ui/hooks/useProFeature';
import {useHome} from './useHome';
import {useSwipeTutorial} from '../../../../ui/hooks/useSwipeTutorial';
import {SwipeTutorialTooltip} from '../../../../ui/atoms/SwipeTutorialTooltip';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {EmptyState} from '../../../../ui/atoms/EmptyState';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {SheetManager} from 'react-native-actions-sheet';
import {BudgetMeter} from '../../../../ui/molecules/BudgetMeter';
import {DataErrorBanner} from '../../../../ui/atoms/DataErrorBanner';
import {AutoBackupBanner} from '../../../../ui/atoms/AutoBackupBanner';
import {useDataError} from '../../../../ui/hooks/useDataError';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {keptOf} from '../../../../domain/periodMath';
import {gapsAreNil} from '../../../../domain/positions';
import {markTimeToInteractive} from '../../../../platform/startupMarker';
import {monthTitleOf} from '../../../../ui/hooks/useMonthView';
import {logRejection} from '../../../../platform/errorLog';
import {useDialog} from '../../../../ui/context/DialogContext';
import {useCopyLastMonthIncome} from '../../hooks/useCopyLastMonthIncome';
import {Row} from '../../../../ui/molecules/Row';
import {useFabScroll} from '../../../../ui/hooks/useFabScroll';
import {useListEndSpace} from '../../../../ui/context/BottomBarContext';
import {isIsoDay} from '../../../../domain/dates';

/** The budget card's bills link: the list of what is coming up. */
const openComingUp = () => navigate('RecurringScreen');

/** A Value change or Check gap total: "+₹289", "−₹150", "₹0". */
const signedOf = (format: (amount: number) => string, amount: number): string =>
  amount > 0 ? `+${format(amount)}` : amount < 0 ? `−${format(-amount)}` : format(0);

/** A day header opens that day (C25), as the Reports calendar does; a header of another sort names no day. */
const openDay = (date: string) => {
  if (isIsoDay(date)) {
    navigate('EverydayTransactionScreen', {isDate: date});
  }
};

/** A failing automatic backup's line (M8) opens the backup's own screen. */
const openSearch = () => navigate('SearchScreen');
const openAutoBackup = () => navigate('AutoBackupScreen');

/** Thunk domains Home loads from; a failure in any of them shows the banner. */
const HOME_DOMAINS = ['expense', 'budget', 'user', 'currency', 'category'];

/**
 * The list's end clears the add button (F97) and the floating tab bar. A footer item, not the content padding, so the list's own layout counts it on both platforms.
 */
const FabClearance = () => <View testID="home-fab-clearance" style={{height: useListEndSpace()}} />;
const fabClearance = <FabClearance />;

export const HomeScreen = () => {
  // X17: the add button fades out of the way while the list scrolls down.
  const fabScroll = useFabScroll();
  const {colors, userName, refresh, month, totals, budget, gaps, comingUp, list} = useHome();
  const {t} = useTranslation();
  // Only the name the person gave: none (blank, or the stored placeholder) means no greeting.
  const greeting = userName ? t('home.greeting', {name: userName}) : '';
  const formatAmount = useFormatAmount();
  const {showAlert} = useDialog();
  // "Same as last month? Copy": money in is entered on Home now (round three, the thesis).
  const copyIncome = useCopyLastMonthIncome(month.yearMonth);
  // Named as its title would name it: "November" this year, "Dec 2025" another (F45).
  const copyFrom = copyIncome.from ? monthTitleOf(copyIncome.from).shown : null;
  const handleCopy = useCallback(() => {
    logRejection(
      copyIncome.copy().then(async ok => {
        if (!ok) {
          await showAlert({type: 'error', message: t('money.copyFailed')});
        }
      }),
    );
  }, [copyIncome, showAlert, t]);
  const {shouldShowTutorial, tutorialRef, dismissTutorial} = useSwipeTutorial({
    screen: 'home',
    itemCount: list.transactions.length,
  });

  const amountsHidden = usePreference(amountsHiddenPreference);
  const turnAmounts = useCallback(() => amountsHiddenPreference.set(!amountsHiddenPreference.get()), []);
  const goToThisMonth = useThisMonth(month.select);
  const again = useTabAgain<ListScroller>(goToThisMonth, fabScroll.onScroll);
  const openMonthPicker = useCallback(() => {
    void SheetManager.show('month-year-picker-sheet', {
      payload: {
        selectedMonth: month.index,
        selectedYear: month.year,
        availableYears: month.availableYears,
        onSelect: month.select,
      },
    });
  }, [month.index, month.year, month.availableYears, month.select]);

  // Money in and Kept (D-D keeps them): only once the month has money in, so spending stays the headline (R4).
  const keptLine =
    totals.received > 0
      ? keptOf(totals.received, totals.spent) >= 0
        ? t('money.receivedLine', {
            received: formatAmount(totals.received),
            kept: formatAmount(keptOf(totals.received, totals.spent)),
          })
        : t('money.overReceivedLine', {
            received: formatAmount(totals.received),
            over: formatAmount(keptOf(totals.spent, totals.received)),
          })
      : undefined;
  // Pro (thesis S4, S6): the month's Value change and Check gap, only when one of them is not zero
  // (D-D; H11), money in or not: the owner's D-D ruling wins over P5-H2's money-in condition. Same
  // gapsAreNil as Reports. A sentence, so PrimaryText, never Amount (P4-C10).
  const gapLine =
    gaps && !gapsAreNil(gaps)
      ? gaps.grossAdjustments > 0
        ? t('home.gapLineCheckGross', {
            value: signedOf(formatAmount, gaps.revaluations),
            gap: signedOf(formatAmount, gaps.adjustments),
            gross: formatAmount(gaps.grossAdjustments),
          })
        : t('home.gapLineCheck', {
            value: signedOf(formatAmount, gaps.revaluations),
            gap: signedOf(formatAmount, gaps.adjustments),
          })
      : '';

  // The pages under Money: they were tabs of their own in zero.
  const holdings = useProFeature('accounts');
  const repeats = useProFeature('recurring');
  const shortcuts = useMemo(
    (): Shortcut[] => [
      ...(holdings
        ? [
            {
              key: 'accounts',
              icon: 'credit-card' as const,
              label: t('accounts.listTitle'),
              onPress: () => navigate('MoneyScreen'),
            },
          ]
        : []),
      {key: 'debts', icon: 'users-2', label: t('debts.title'), onPress: () => navigate('DebtsScreen')},
      {key: 'categories', icon: 'shapes', label: t('categories.title'), onPress: () => navigate('CategoryScreen')},
      ...(repeats ? [{key: 'repeats', icon: 'repeat' as const, label: t('home.repeats'), onPress: openComingUp}] : []),
    ],
    [holdings, repeats, t],
  );

  const listHeader = useMemo(
    () => (
      <View style={gs.mx16}>
        {/* Owner walk 2026-12-12: "Hello, <name>" is back, a quiet line over the month's figure. The
            month stays the title (D-E), so the two never share the bar; the line wraps at large text. */}
        {greeting ? (
          <View testID="home-greeting" style={gs.mb10}>
            <PrimaryText token="body" weight="medium" color={colors.secondaryText}>
              {greeting}
            </PrimaryText>
          </View>
        ) : null}
        <DataErrorBanner domains={HOME_DOMAINS} />
        <AutoBackupBanner onPress={openAutoBackup} />
        {/* The month's one figure, on the screen's one deep card (the design's home). */}
        <HeroCard
          testID="home-hero"
          label={t('home.spent')}
          figure={formatBalance(formatAmount, totals.spent)}
          note={keptLine}
          trailing={
            <View style={styles.eye}>
              <IconButton
                icon={amountsHidden ? 'eye-off' : 'eye'}
                color={colors.onHeroQuiet}
                accessibilityLabel={amountsHidden ? t('home.showAmounts') : t('home.hideAmounts')}
                onPress={turnAmounts}
                testID="home-eye"
              />
            </View>
          }>
          {gapLine ? (
            <View testID="home-gap-line">
              <PrimaryText token="meta" color={colors.onHeroQuiet}>
                {gapLine}
              </PrimaryText>
            </View>
          ) : null}
        </HeroCard>
        {budget ? (
          <View style={[gs.roundedCard, styles.budget, {backgroundColor: colors.containerColor}]}>
            <BudgetMeter status={budget} isCurrentMonth={month.isCurrent} onBillsPress={openComingUp} />
          </View>
        ) : null}
        <ShortcutTiles shortcuts={shortcuts} />
        {copyFrom ? (
          <TouchableOpacity
            onPress={handleCopy}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('money.copyFromMonth', {month: copyFrom})}
            testID="home-copy-income"
            // At large text the chip wraps inside the screen rather than growing past it (F92).
            style={[
              gs.rowCenter,
              gs.wrap,
              gs.selfStart,
              styles.chip,
              gs.gap6,
              gs.px14,
              gs.py10,
              gs.mt10,
              gs.minTouch,
              gs.roundedFull,
              {backgroundColor: colors.secondaryAccent},
            ]}>
            <PrimaryText token="meta" color={colors.primaryText} style={gs.flexShrink}>
              {t('money.sameAsLastMonth', {month: copyFrom})}
            </PrimaryText>
            <PrimaryText token="meta" weight="semibold" color={colors.accent}>
              {t('money.copyLastMonth')}
            </PrimaryText>
          </TouchableOpacity>
        ) : null}
        {/* Owner walk 2026-12-12: no list of plans on Home. One light way into Coming up: the meter's
            "Bills due" link when it shows, else this one compact row (it stays while there is any rule,
            even with nothing due before month end: Coming up is where a rule is resumed, REC-4). */}
        {(comingUp.count > 0 || comingUp.hasRules) && !(budget && budget.billsStillDue > 0) ? (
          <View style={gs.mt16}>
            <Row
              container="card"
              appearance="planned"
              icon="repeat"
              title={t('home.comingUpHeading')}
              value={comingUp.total > 0 ? formatAmount(comingUp.total) : undefined}
              onPress={openComingUp}
              accessibilityLabel={t('home.comingUpButton', {amount: formatAmount(comingUp.total)})}
              accessibilityHint={t('home.comingUpHint')}
              testID="home-coming-up"
            />
          </View>
        ) : null}
      </View>
    ),
    [
      amountsHidden,
      turnAmounts,
      comingUp,
      greeting,
      gapLine,
      keptLine,
      month.isCurrent,
      totals.spent,
      budget,
      colors,
      formatAmount,
      t,
      copyFrom,
      handleCopy,
      shortcuts,
    ],
  );

  // A failed load is not "no transactions yet": the banner above says so.
  const dataError = useDataError(HOME_DOMAINS);
  // H12: the current month says how to start; a past month says it had nothing, by name.
  const listEmpty = useMemo(
    () =>
      dataError ? undefined : (
        <View style={gs.px16}>
          <EmptyState
            colors={colors}
            type={'Transactions'}
            message={month.isCurrent ? t('home.emptyMonth') : t('home.emptyPastMonth', {month: month.title.shown})}
          />
        </View>
      ),
    [colors, dataError, month.isCurrent, month.title.shown, t],
  );

  return (
    <>
      <PrimaryView colors={colors} useBottomPadding={false} useSidePadding={false}>
        <TurnPages
          at={month.yearMonth}
          onTurn={month.shift}
          canGoForward={month.canGoForward}
          head={
            // D-E: the month is the title, "‹ December ▾ ›" at 24; no avatar. The greeting is the list's first line.
            <View style={gs.px16}>
              <AppBar
                variant="tab"
                title={
                  <PeriodTitle
                    period={month.title}
                    size="screen"
                    onShift={month.shift}
                    canGoForward={month.canGoForward}
                    onOpenPicker={openMonthPicker}
                    testID="home-period"
                  />
                }
              />
            </View>
          }>
          {shouldShowTutorial && <SwipeTutorialTooltip onDismiss={dismissTutorial} />}
          <TransactionList
            allExpenses={list.transactions}
            refunds={list.refunds}
            refundedByExpense={list.refundedByExpense}
            accountNames={list.accountNames}
            incomes={list.incomes}
            edgeToEdge
            targetMonth={month.yearMonth}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={listEmpty}
            refreshing={refresh.refreshing}
            onRefresh={refresh.onRefresh}
            ListFooterComponent={fabClearance}
            tutorialSwipeRef={tutorialRef}
            listRef={again.scroller}
            onScroll={again.onScroll}
            onRowsCommitted={markTimeToInteractive}
            sortable
            onSearch={openSearch}
            onDayPress={openDay}
          />
        </TurnPages>
      </PrimaryView>
      <BackToNow away={!month.isCurrent} label={t('common.thisMonth')} onPress={goToThisMonth} />
      <AddFab
        kind="expense"
        onPress={() => navigate('AddTransactionsScreen')}
        label={t('home.addTransaction')}
        colors={colors}
        scrolledAway={fabScroll.fabAway}
      />
    </>
  );
};

const styles = StyleSheet.create({
  // The button's box hangs into the card's padding, so the card stays as tall as it was.
  eye: {margin: -SPACE.md},
  chip: {maxWidth: '100%'},
  budget: {padding: SPACE.lg, marginBottom: SPACE.md},
});
