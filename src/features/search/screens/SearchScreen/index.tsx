import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {FigureLine} from '../../../../ui/molecules/FigureLines';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import type {FoundGroup, FoundKind, SearchRecord} from '../../../../domain/search';
import type {CategoryRef} from '../../../../domain/types';
import type {IconName} from '../../../../ui/atoms/IconRegistry';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {useSearch} from '../../hooks/useSearch';

/** How many of a kind show before "Show all". */
const FEW = 6;

const GROUP_TITLES = {
  expense: 'search.expense',
  time: 'search.time',
  task: 'search.task',
  income: 'search.income',
} as const satisfies Record<FoundKind, string>;

const ICONS: Record<FoundKind, IconName> = {
  expense: 'wallet',
  time: 'timer',
  task: 'list-checks',
  income: 'arrow-down-circle',
};

const open = ({kind, id}: SearchRecord): void => {
  switch (kind) {
    case 'expense':
      return navigate('UpdateTransactionScreen', {expenseId: id});
    case 'income':
      return navigate('UpdateIncomeScreen', {incomeId: id});
    case 'time':
      return navigate('TimeEntryScreen', {entryId: id});
    case 'task':
      return navigate('TaskScreen', {taskId: id});
  }
};

/** What was found of one kind: what it came to this month and the one before, and each time it was. */
const Found: React.FC<{
  group: FoundGroup & {thisMonth: FoundGroup; lastMonth: FoundGroup};
  categoryOf: (id: string | null) => CategoryRef | undefined;
}> = ({group, categoryOf}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  const [allShown, setAllShown] = useState(false);
  const {kind, items} = group;
  const figure = (part: {amount: number; ms: number}): string =>
    kind === 'time' ? formatDuration(part.ms) : formatAmount(part.amount);
  const times = (part: FoundGroup): string =>
    t('search.partOf', {figure: figure(part), times: t('search.times', {count: part.items.length})});
  const when = (item: SearchRecord): string =>
    item.day === '' ? t('tasks.anyDay') : formatDisplayDate(item.day, 'weekdayDayMonth');
  const shown = allShown ? items : items.slice(0, FEW);

  return (
    <>
      <SectionHeader title={t(GROUP_TITLES[kind])} trailing={kind === 'task' ? String(items.length) : figure(group)} />
      {kind === 'task' ? null : (
        <View style={[styles.months, {backgroundColor: colors.accentSoft}]}>
          <FigureLine label={t('search.thisMonth')} figure={times(group.thisMonth)} color={colors.onAccentSoft} bold />
          <FigureLine label={t('search.lastMonth')} figure={times(group.lastMonth)} color={colors.onAccentSoft} />
        </View>
      )}
      <ListSection>
        {shown.map(item => {
          const category = categoryOf(item.categoryId);
          const day = item.done ? t('search.doneOn', {day: when(item)}) : when(item);
          return (
            <Row
              key={item.id}
              icon={category ? undefined : ICONS[kind]}
              dynamicIcon={category?.icon || undefined}
              tint={category?.color}
              title={item.title || category?.name || t('time.noName')}
              subtitle={category ? `${day} · ${category.name}` : day}
              amount={kind === 'task' ? undefined : figure({amount: item.amount ?? 0, ms: item.ms ?? 0})}
              onPress={() => open(item)}
              chevron={false}
              testID={`found-${item.id}`}
            />
          );
        })}
        {items.length > shown.length ? (
          <Row
            icon="chevron-down"
            title={t('search.showAll', {total: items.length})}
            onPress={() => setAllShown(true)}
            chevron={false}
          />
        ) : null}
      </ListSection>
    </>
  );
};

/** Everything by a word (Spent): "taxi" gives every ride, what they cost this month and the one before, and how long they took. */
export const SearchScreen: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {query, setQuery, ready, groups, often, categoryOf} = useSearch();
  const typed = query.trim() !== '';

  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('search.title')} onBack={goBack} />
      <CustomInput
        colors={colors}
        input={query}
        setInput={setQuery}
        placeholder={t('search.placeholder')}
        leading="search"
        autoCapitalize="none"
        autoFocus
        returnKeyType="search"
        testID="search-input"
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.end}>
        {typed ? null : (
          <>
            <PrimaryText token="body" color={colors.secondaryText} style={styles.words}>
              {t('search.lead')}
            </PrimaryText>
            {often.length > 0 ? (
              <>
                <SectionHeader title={t('search.often')} />
                <View style={styles.often}>
                  {often.map(title => (
                    <Pill key={title} tone="quiet" label={title} onPress={() => setQuery(title)} />
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
        {groups.map(group => (
          // Another word starts its lists folded again.
          <Found key={`${group.kind}:${query}`} group={group} categoryOf={categoryOf} />
        ))}
        {typed && ready && groups.length === 0 ? (
          <PrimaryText token="body" color={colors.secondaryText} style={[styles.words, gs.textCenter]}>
            {t('search.nothing', {query: query.trim()})}
          </PrimaryText>
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  words: {marginTop: SPACE.lg},
  often: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.md},
  months: {borderRadius: RADIUS.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm, marginBottom: SPACE.sm},
  end: {paddingBottom: SPACE.xxl},
});
