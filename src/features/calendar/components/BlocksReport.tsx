import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import {Icon} from '../../../ui/atoms/Icons';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {hexToRgba} from '../../../ui/colorUtils';
import {DayBars} from '../../../ui/molecules/DayBars';
import {ListSection} from '../../../ui/molecules/ListSection';
import {ShowAll} from '../../../ui/molecules/ShowAll';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';
import type {BlockTotal} from '../../../domain/blockReport';
import type {Period} from '../../../domain/period';
import {MINUTE_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {navigate} from '../../../platform/navigationUtils';
import {useBlocksReport} from '../hooks/useBlocksReport';

/** How many of the things paid for in a block its detail names. */
const TITLES = 5;
/** The part of a block nothing was named in is its own colour, fainter. */
const REST = 0.4;
/** Past a week, every fifth bar has its date under it. */
const NAMED_EVERY = 5;

/** Under an opened block: its days as bars, each a tap away on the calendar, and what was paid for in it. */
const BlockDetail: React.FC<{total: BlockTotal; average: string}> = ({total: {days, titles}, average}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [allTitles, setAllTitles] = useState(false);
  const picked = days.find(one => one.day === pickedDay);
  const week = days.length <= 7;
  return (
    <View style={styles.detail} testID="block-detail">
      <PrimaryText token="meta" weight="semibold" accessibilityLiveRegion="polite">
        {picked
          ? [
              formatDisplayDate(picked.day, 'weekdayDayMonth'),
              formatDuration(picked.ms),
              ...(picked.spent > 0 ? [t('time.spentDuring', {amount: formatAmount(picked.spent)})] : []),
            ].join(' · ')
          : average}
      </PrimaryText>
      <DayBars
        bars={days.map(({day, ms}, index) => ({
          key: day,
          label: week
            ? formatDisplayDate(day, 'weekdayShort')
            : index % NAMED_EVERY === 0
              ? String(Number(day.slice(8)))
              : '',
          spoken: t('timeReport.daySpoken', {day: formatDisplayDate(day, 'weekdayLong'), length: formatDuration(ms)}),
          value: ms,
        }))}
        selectedKey={pickedDay}
        onSelect={key => setPickedDay(current => (current === key ? null : key))}
      />
      {picked ? (
        <View style={styles.open}>
          <Pill
            tone="quiet"
            icon="calendar"
            label={t('schedule.showDay')}
            onPress={() => navigate('TabStack', {screen: 'CalendarScreen', params: {day: picked.day}})}
            testID="block-show-day"
          />
        </View>
      ) : null}
      {titles.length > 0 ? (
        <PrimaryText token="meta" weight="semibold" style={styles.paidFor}>
          {t('schedule.paidFor')}
        </PrimaryText>
      ) : null}
      {(allTitles ? titles : titles.slice(0, TITLES)).map(paid => (
        <View key={paid.title} accessible style={styles.line}>
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.title}>
            {t('schedule.oftenPaid', {title: paid.title, count: paid.count})}
          </PrimaryText>
          <PrimaryText token="meta" variant="number">
            {formatAmount(paid.spent)}
          </PrimaryText>
        </View>
      ))}
      <ShowAll total={titles.length} few={TITLES} all={allTitles} onToggle={() => setAllTitles(all => !all)} />
    </View>
  );
};

interface BlockTotalRowProps {
  total: BlockTotal;
  /** The longest block's time: the bars are drawn beside it. */
  longest: number;
  index: number;
  open: boolean;
  onPress: () => void;
}

/** One kind of block: how long, how much of it went to something with a name, and what was paid in it. */
const BlockTotalRow: React.FC<BlockTotalRowProps> = ({total, longest, index, open, onPress}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  const {title, color, ms, namedMs, days, payments, spent, titles} = total;
  const average = t('schedule.aDay', {length: formatDuration(ms / days.length)});
  const named = namedMs >= MINUTE_MS;
  const rest = hexToRgba(color, REST);
  // The two parts of the bar, each with its own colour before its words.
  const parts = named
    ? [
        {color, words: t('schedule.named', {length: formatDuration(namedMs)})},
        ...(ms - namedMs >= MINUTE_MS
          ? [{color: rest, words: t('schedule.notNamed', {length: formatDuration(ms - namedMs)})}]
          : []),
      ]
    : [];
  const often = titles[0];
  const money =
    payments > 0
      ? [
          t('schedule.payments', {count: payments, amount: formatAmount(spent)}),
          ...(often && often.count > 1 ? [t('schedule.oftenPaid', {title: often.title, count: often.count})] : []),
        ].join(' · ')
      : null;
  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{expanded: open}}
        accessibilityLabel={[title, formatDuration(ms), ...(named ? parts.map(part => part.words) : [average]), money]
          .filter(Boolean)
          .join(', ')}
        testID={`block-total-${total.key}`}
        style={({pressed}) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.line}>
          <PrimaryText token="body" weight="medium" style={styles.title}>
            {title}
          </PrimaryText>
          <PrimaryText token="body" weight="semibold" variant="number">
            {formatDuration(ms)}
          </PrimaryText>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={18} color={colors.secondaryText} />
        </View>
        <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
          <GrowBar direction="along" index={index} share={ms / longest} color={rest} />
          <View style={StyleSheet.absoluteFill}>
            <GrowBar direction="along" index={index} share={namedMs / longest} color={color} />
          </View>
        </View>
        {named ? (
          <View style={styles.parts}>
            {parts.map(part => (
              <View key={part.words} style={styles.part}>
                <View style={[styles.dot, {backgroundColor: part.color}]} />
                <PrimaryText token="meta" color={colors.secondaryText}>
                  {part.words}
                </PrimaryText>
              </View>
            ))}
          </View>
        ) : (
          <PrimaryText token="meta" color={colors.secondaryText}>
            {average}
          </PrimaryText>
        )}
        {money ? (
          <PrimaryText token="meta" color={colors.secondaryText}>
            {money}
          </PrimaryText>
        ) : null}
      </Pressable>
      {open ? <BlockDetail total={total} average={average} /> : null}
    </View>
  );
};

/**
 * On Stats, Time, and under a week or a month of the calendar: how long each time block was, how much
 * of it went to named things, and what was paid in it. A block's time is never added to theirs.
 */
export const BlocksReport: React.FC<{period: Period}> = ({period}) => {
  const {t} = useTranslation();
  const totals = useBlocksReport(period);
  const [open, setOpen] = useState<string | null>(null);
  if (!totals || totals.length === 0) {
    return null;
  }
  const longest = Math.max(...totals.map(total => total.ms));
  return (
    <ListSection title={t('schedule.blocksTitle')}>
      {totals.map((total, index) => (
        <BlockTotalRow
          key={total.key}
          total={total}
          longest={longest}
          index={index}
          open={open === total.key}
          onPress={() => setOpen(current => (current === total.key ? null : total.key))}
        />
      ))}
    </ListSection>
  );
};

const styles = StyleSheet.create({
  row: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md, gap: 6},
  line: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm},
  title: {flex: 1},
  track: {height: 8, borderRadius: 6, overflow: 'hidden'},
  parts: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.md, rowGap: 2},
  part: {flexDirection: 'row', alignItems: 'center', gap: 6},
  dot: {width: 8, height: 8, borderRadius: 4},
  detail: {paddingHorizontal: SPACE.lg, paddingBottom: SPACE.lg, gap: SPACE.sm},
  open: {flexDirection: 'row', paddingVertical: 6},
  paidFor: {marginTop: SPACE.sm},
  pressed: {opacity: 0.7},
});
