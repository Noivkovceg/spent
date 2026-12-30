import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {lastDayOf, periodKeyOf} from '../../../../domain/period';
import {titleKey} from '../../../../domain/titleKey';
import type {HomeStackParamList} from '../../../../navigation/types';
import {formatDisplayDate, formatMonthLabel, getWeekdayNames} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {weekStartOffset, weekStartPreference} from '../../../../platform/weekStart';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useMonthStartDay} from '../../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {OpenRow} from '../../../../ui/molecules/OpenRow';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {ShowAll} from '../../../../ui/molecules/ShowAll';
import {TwoSides} from '../../components/TwoSides';
import {useTogether} from '../../hooks/useTogether';

/** How many days show before "Show all". */
const FEW = 8;

/**
 * What stands behind one line of "Days that go together": an average day with the thing and one without, the
 * same by month and within each weekday (is it the thing, or only the weekend?), and the days themselves.
 */
export const TogetherScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  const monthStartDay = useMonthStartDay();
  const offset = weekStartOffset(usePreference(weekStartPreference));
  const {params} = useRoute<RouteProp<HomeStackParamList, 'TogetherScreen'>>();
  const {mark, measure, period} = params;
  const read = useTogether(params);
  const [side, setSide] = useState<'with' | 'without'>('with');
  const [all, setAll] = useState(false);
  const say = (value: number): string =>
    measure === 'money' ? formatAmount(Math.round(value)) : formatDuration(value);
  const sidesOf = ({withIt, without}: {withIt: number | null; without: number | null}) => [
    {key: 'with' as const, label: t('statDetail.sideWith'), value: withIt},
    {key: 'without' as const, label: t('statDetail.sideWithout'), value: without},
  ];
  const mostOf = (rows: ReadonlyArray<{withIt: number | null; without: number | null}>): number =>
    Math.max(1, ...rows.flatMap(({withIt, without}) => [withIt ?? 0, without ?? 0]));
  const card = [gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}];
  const days = (read?.days ?? [])
    .filter(({marked}) => marked === (side === 'with'))
    .sort((a, b) => b.value - a.value || (a.day < b.day ? 1 : -1));
  const weekdays = Array.from({length: 7}, (_, index) => (index + offset) % 7).flatMap(weekday => {
    const own = read?.weekdays[weekday];
    // Only a weekday with both kinds of day can be compared.
    return own && own.withIt !== null && own.without !== null ? [{weekday, ...own}] : [];
  });

  const open = (): void => {
    const last = lastDayOf(period);
    if (mark.of === 'habit') {
      if (read?.habitId) {
        navigate('HabitScreen', {habitId: read.habitId});
      }
    } else if (mark.of === 'paid') {
      navigate('MoneyDetailScreen', {of: 'thing', key: mark.title, yearMonth: periodKeyOf(last, monthStartDay)});
    } else {
      navigate('TimeDetailScreen', {
        of: 'activity',
        key: titleKey(mark.title),
        title: mark.title,
        length: 'month',
        back: 0,
      });
    }
  };

  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={mark.title} onBack={goBack} />
      <ScrollView testID="together-page" showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        {read && read.days.length > 0 ? (
          <>
            <SectionHeader
              title={t(
                measure === 'money' ? 'statDetail.money' : measure === 'phone' ? 'statDetail.phone' : 'statDetail.time',
              )}
              trailing={t('time.fromTo', {
                from: formatDisplayDate(period.start, 'dayMonth'),
                to: formatDisplayDate(lastDayOf(period), 'dayMonth'),
              })}
            />
            <View style={card} testID="together-all">
              <TwoSides sides={sidesOf(read)} most={mostOf([read])} say={say} />
              <PrimaryText token="meta" color={colors.secondaryText}>
                {t('lifeTrends.togetherNote')}
              </PrimaryText>
              <OpenRow label={t('statDetail.openIt', {name: mark.title})} onPress={open} testID="open-mark" />
            </View>

            {read.months.length > 1 ? (
              <>
                <SectionHeader title={t('statDetail.byMonth')} />
                <View style={card}>
                  {read.months.map(month => (
                    <View key={month.key} style={styles.group}>
                      <PrimaryText token="meta" weight="semibold">
                        {formatMonthLabel(month.period)}
                      </PrimaryText>
                      <TwoSides sides={sidesOf(month)} most={mostOf(read.months)} say={say} />
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {weekdays.length > 0 ? (
              <>
                <SectionHeader title={t('statDetail.byWeekdayToo')} />
                <View style={card}>
                  {weekdays.map(({weekday, ...own}) => (
                    <View key={weekday} style={styles.group}>
                      <PrimaryText token="meta" weight="semibold">
                        {getWeekdayNames()[weekday]}
                      </PrimaryText>
                      <TwoSides sides={sidesOf(own)} most={mostOf(weekdays)} say={say} />
                    </View>
                  ))}
                  <PrimaryText token="meta" color={colors.secondaryText}>
                    {t('statDetail.byWeekdayNote')}
                  </PrimaryText>
                </View>
              </>
            ) : null}

            <SectionHeader title={t('statDetail.whichDays')} />
            <ChoiceChips<'with' | 'without'>
              choices={sidesOf(read).map(({key, label}) => ({key, label}))}
              value={side}
              onChange={next => {
                setSide(next);
                setAll(false);
              }}
            />
            <ListSection>
              {(all ? days : days.slice(0, FEW)).map(({day, value}) => (
                <Row
                  key={day}
                  icon="calendar"
                  title={formatDisplayDate(day, 'weekdayDayMonth')}
                  amount={say(value)}
                  onPress={() => navigate('TabStack', {screen: 'CalendarScreen', params: {day}})}
                />
              ))}
            </ListSection>
            <ShowAll total={days.length} few={FEW} all={all} onToggle={() => setAll(now => !now)} />
          </>
        ) : read ? (
          <PrimaryText token="body" color={colors.secondaryText}>
            {t('statDetail.none')}
          </PrimaryText>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg, gap: SPACE.md},
  group: {gap: SPACE.xs},
});
