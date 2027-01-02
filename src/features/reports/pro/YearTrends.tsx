import React, {useMemo, useState, type ReactNode} from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {lastDayOf} from '../../../domain/period';
import {gapsAreNil} from '../../../domain/positions';
import {categorySeries, rangeTotal, topCategories, trendColumns, type TrendPoint} from '../../../domain/trends';
import {formatBalance, signedAmount} from '../../../ui/accountWords';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {navigate} from '../../../platform/navigationUtils';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {usePeriodArticulation} from '../../../ui/hooks/usePeriodArticulation';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {HintDisclosure} from '../../../ui/molecules/HintDisclosure';
import {OpenRow} from '../../../ui/molecules/OpenRow';
import {PeriodTitle} from '../../../ui/molecules/PeriodTitle';
import {TrendCategoryRows} from '../components/TrendCategoryRows';
import {TrendColumns} from '../components/TrendColumns';
import {TrendFigure} from '../components/TrendFigure';
import type {YearFigures} from '../hooks/useYearTrends';

/** As many categories as under the months. */
const MAX_CATEGORIES = 6;

interface YearTrendsProps {
  trends: YearFigures;
  /** The switch between months and years, in the card's corner as it is over the months. */
  range: ReactNode;
  /** "2027 so far" for the year still running. */
  nameOf: (year: TrendPoint) => string;
  categoryName: (id: string) => string;
  /** To the months of a year. */
  onOpen: (year: string) => void;
}

/**
 * Trends by whole years: one column a year, drawn and read as the months are, with the figures of the
 * tapped year above and its categories below. What is behind a year is its months, so every figure
 * opens those. Nothing is called usual here: a year still running says "so far", and is in no average.
 */
export const YearTrends: React.FC<YearTrendsProps> = ({trends, range, nameOf, categoryName, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const {shown, runningKey} = trends;
  const tops = useMemo(() => topCategories(shown, MAX_CATEGORIES), [shown]);
  const category = categoryId !== null && tops.includes(categoryId) ? categoryId : null;
  const chart = useMemo(() => trendColumns(shown, category ?? undefined), [shown, category]);
  const newest = shown.at(-1);
  const picked = shown.find(({key}) => key === pickedKey);
  const selected = picked ?? newest;
  const whole = usePeriodArticulation(selected?.period.start ?? null, selected ? lastDayOf(selected.period) : null);
  const card = [gs.p15, gs.roundedCard, gs.mb15, {backgroundColor: colors.containerColor}];

  if (!selected || !newest) {
    return (
      <View style={card}>
        {range}
        <PrimaryText
          token="meta"
          color={trends.failed ? colors.error : colors.secondaryText}
          accessibilityLiveRegion="polite"
          style={gs.mt10}>
          {t(trends.failed ? 'trends.loadFailed' : 'trends.empty')}
        </PrimaryText>
      </View>
    );
  }

  const open = () => onOpen(selected.key);
  const spentIn = (year: TrendPoint): number => (category === null ? year.spent : (year.byCategory[category] ?? 0));
  const running = selected.key === runningKey;
  const spoken = (field: string, value: string): string => t('common.fieldValue', {field, value});
  const received = formatAmount(selected.received);
  const spent = formatAmount(spentIn(selected));
  const kept = formatBalance(formatAmount, selected.kept);
  const {before} = trends;
  /** This year against last year on the same day: the whole of last year would be no match for it. */
  const sameDay = (): string | null => {
    if (!running || before === null) {
      return null;
    }
    const then = spentIn(before.point);
    const change = spentIn(selected) - then;
    const words = {
      day: formatDisplayDate(before.day, 'dayMonth'),
      amount: formatAmount(then),
      change: formatAmount(Math.abs(change)),
    };
    return change === 0
      ? t('trends.sameDaySame', words)
      : change > 0
        ? t('trends.sameDayMore', words)
        : t('trends.sameDayLess', words);
  };
  const sameDayLine = sameDay();
  const rowsLabel = picked ? nameOf(picked) : t('trends.years', {count: shown.length});

  return (
    <>
      <View style={card} testID="year-trends">
        <View style={[gs.rowBetweenCenter, gs.wrap, gs.gap8]}>
          <PeriodTitle
            period={{label: selected.key, name: selected.key, shortLabel: selected.key, isCurrentYear: true}}
            size="bar"
            suffix={running ? t('trends.soFar') : undefined}
            testID="trends-year"
          />
          {range}
        </View>

        <View style={[gs.row, gs.wrap, gs.itemsStart, gs.gap12, styles.figures]}>
          {category === null ? (
            <>
              <TrendFigure
                label={t('trends.moneyIn')}
                spoken={spoken(t('trends.received'), received)}
                value={received}
                onPress={open}
              />
              <TrendFigure
                label={t('trends.spent')}
                spoken={spoken(t('trends.spent'), spent)}
                value={spent}
                onPress={open}
              />
              <TrendFigure
                label={t('trends.kept')}
                spoken={spoken(t('trends.kept'), kept)}
                value={kept}
                onPress={open}
                color={selected.kept >= 0 ? colors.positive : colors.owed}
                // As for a month: one still running is no result yet, so its share is not said.
                note={
                  selected.received > 0 && !running
                    ? t('trends.keptShare', {percent: Math.round((selected.kept / selected.received) * 100)})
                    : undefined
                }
              />
            </>
          ) : (
            <>
              <TrendFigure
                label={t('trends.spentOn', {name: categoryName(category)})}
                spoken={spoken(t('trends.spentOn', {name: categoryName(category)}), spent)}
                value={spent}
                onPress={open}
                swatch={colors.secondaryText}
              />
              <TouchableOpacity
                onPress={() => setCategoryId(null)}
                accessibilityRole="button"
                style={[gs.px12, gs.roundedFull, gs.minTouch, {backgroundColor: colors.secondaryAccent}]}>
                <PrimaryText token="meta" weight="semibold" color={colors.secondaryText}>
                  {t('trends.allCategories')}
                </PrimaryText>
              </TouchableOpacity>
            </>
          )}
        </View>

        {sameDayLine === null ? null : (
          <View style={gs.mt10} testID="same-day-last-year">
            <PrimaryText token="meta">{sameDayLine}</PrimaryText>
            {before?.since ? (
              <PrimaryText token="meta" color={colors.secondaryText}>
                {t('trends.sameDaySince', {day: formatDisplayDate(before.since, 'dayMonth')})}
              </PrimaryText>
            ) : null}
          </View>
        )}

        {category === null && whole && !gapsAreNil(whole) ? (
          <PrimaryText token="meta" weight="regular" color={colors.secondaryText} style={gs.mt8}>
            {t('trends.gapsLine', {
              value: signedAmount(formatAmount, whole.revaluations),
              unexplained: signedAmount(formatAmount, whole.adjustments),
              gross: formatAmount(whole.grossAdjustments),
            })}
          </PrimaryText>
        ) : null}

        <View style={styles.chart}>
          <TrendColumns
            columns={shown.map((year, index) => ({
              key: year.key,
              label: year.key,
              spoken:
                category === null
                  ? t('trends.columnLabel', {
                      month: nameOf(year),
                      received: formatAmount(year.received),
                      spent: formatAmount(year.spent),
                      kept: formatBalance(formatAmount, year.kept),
                    })
                  : t('trends.barLabel', {month: nameOf(year), value: formatAmount(spentIn(year))}),
              spent: chart.columns[index]?.spent ?? 0,
              kept: chart.columns[index]?.kept ?? 0,
              over: chart.columns[index]?.over ?? 0,
            }))}
            selectedKey={selected.key}
            runningKey={runningKey}
            usual={null}
            // As with the months: the picked one again, or the newest, lets the pick go.
            onSelect={key => setPickedKey(now => (now === key || key === newest.key ? null : key))}
          />
        </View>

        <PrimaryText token="meta" weight="regular" color={colors.secondaryText} style={gs.mt10}>
          {shown.length === 1 ? t('trends.oneYear') : t('trends.monthStillRunning', {month: runningKey})}
        </PrimaryText>
        <OpenRow label={t('trends.yearByMonths', {year: selected.key})} onPress={open} testID="open-year" />
        <OpenRow
          label={t('yearReview.open', {year: selected.key})}
          onPress={() => navigate('YearReviewScreen', {year: Number(selected.key)})}
          testID="open-year-review"
        />
      </View>

      <TrendCategoryRows
        title={t('trends.categories')}
        trailing={rowsLabel}
        rows={tops.map(id => {
          const name = categoryName(id);
          const amount = formatAmount(picked ? (picked.byCategory[id] ?? 0) : rangeTotal(shown, id));
          return {
            id,
            name,
            series: categorySeries(shown, id),
            amount,
            spoken: picked
              ? t('trends.categoryMonthSpoken', {name, amount, month: rowsLabel})
              : t('trends.categoryRangeSpoken', {name, amount, months: rowsLabel}),
          };
        })}
        selectedId={category}
        hint={t('trends.showInChart')}
        onPress={id => setCategoryId(now => (now === id ? null : id))}
      />
      <View style={styles.note}>
        <HintDisclosure
          id="trends.notFigures"
          mode="required"
          text={t('trends.notFigures')}
          short={t('trends.notFiguresShort')}
        />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  figures: {marginTop: SPACE.md},
  chart: {marginTop: 14},
  note: {marginTop: SPACE.sm, marginBottom: SPACE.sm},
});
