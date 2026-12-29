import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {FigureLine} from '../../../../ui/molecules/FigureLines';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {excerptOf, hasFigure, type FoundGroup, type FoundKind, type SearchRecord} from '../../../../domain/search';
import type {CategoryRef, IsoDay} from '../../../../domain/types';
import type {IconName} from '../../../../ui/atoms/IconRegistry';
import {todayIsoDay} from '../../../../domain/dates';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {useSearch} from '../../hooks/useSearch';

/** How many of a kind show before "Show all". */
const FEW = 6;
/** About what a line under a name has room for. */
const EXCERPT = 70;

/** A day of another year says which. */
const dayStyle = (day: string): 'weekdayDayMonth' | 'date' =>
  day.slice(0, 4) === todayIsoDay().slice(0, 4) ? 'weekdayDayMonth' : 'date';
/** What a diary entry or a habit says beyond its name, which is often its own first line. */
const wordsBeside = ({title, note}: SearchRecord): string => {
  const words = note.trimStart();
  return words.startsWith(title) ? words.slice(title.length) : words;
};

const GROUP_TITLES = {
  expense: 'search.expense',
  time: 'search.time',
  task: 'search.task',
  event: 'search.event',
  diary: 'search.diary',
  habit: 'search.habit',
  income: 'search.income',
} as const satisfies Record<FoundKind, string>;

const ICONS: Record<FoundKind, IconName> = {
  expense: 'wallet',
  time: 'timer',
  task: 'list-checks',
  event: 'calendar',
  diary: 'notebook-pen',
  habit: 'repeat',
  income: 'arrow-down-circle',
};

const open = ({kind, id, opens, day}: SearchRecord): void => {
  switch (kind) {
    case 'expense':
      return navigate('UpdateTransactionScreen', {expenseId: id});
    case 'income':
      return navigate('UpdateIncomeScreen', {incomeId: id});
    case 'time':
      return navigate('TimeEntryScreen', {entryId: id});
    case 'task':
      return navigate('TaskScreen', {taskId: id});
    case 'event':
      return opens === undefined
        ? navigate('BlockScreen', {day: day as IsoDay, blockId: id}) // a stored block's own day
        : navigate('BlockRuleScreen', {ruleId: opens});
    case 'diary':
      return navigate('DiaryEntryScreen', {entryId: id});
    case 'habit':
      return navigate('HabitScreen', {habitId: opens ?? id});
  }
};

/** What was found of one kind: what it came to this month and the one before, and each time it was. */
const Found: React.FC<{
  group: FoundGroup & {thisMonth: FoundGroup; lastMonth: FoundGroup};
  query: string;
  categoryOf: (id: string | null) => CategoryRef | undefined;
}> = ({group, query, categoryOf}) => {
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
  /** When it was, and the words around what was typed where they are not its title; nothing for a habit itself. */
  const under = (item: SearchRecord, category: CategoryRef | undefined): string => {
    const day = item.day === '' ? null : formatDisplayDate(item.day, dayStyle(item.day));
    const when =
      day !== null
        ? item.done
          ? t('search.doneOn', {day})
          : day
        : kind === 'task'
          ? t('tasks.anyDay')
          : kind === 'event'
            ? t('search.everyWeek')
            : null;
    const words = kind === 'diary' || kind === 'habit' ? excerptOf(wordsBeside(item), query, EXCERPT) : '';
    return [when, category?.name, words].filter(Boolean).join(' · ');
  };
  const shown = allShown ? items : items.slice(0, FEW);

  return (
    <>
      <SectionHeader title={t(GROUP_TITLES[kind])} trailing={hasFigure(kind) ? figure(group) : String(items.length)} />
      {!hasFigure(kind) ? null : (
        <View style={[styles.months, {backgroundColor: colors.accentSoft}]}>
          <FigureLine label={t('search.thisMonth')} figure={times(group.thisMonth)} color={colors.onAccentSoft} bold />
          <FigureLine label={t('search.lastMonth')} figure={times(group.lastMonth)} color={colors.onAccentSoft} />
        </View>
      )}
      <ListSection>
        {shown.map(item => {
          const category = categoryOf(item.categoryId);
          return (
            <Row
              key={item.id}
              icon={category ? undefined : ICONS[kind]}
              dynamicIcon={category?.icon || undefined}
              tint={category?.color}
              title={
                item.title ||
                category?.name ||
                (item.photos ? t('diary.photoCount', {count: item.photos}) : t('time.noName'))
              }
              subtitle={under(item, category) || undefined}
              amount={hasFigure(kind) ? figure({amount: item.amount ?? 0, ms: item.ms ?? 0}) : undefined}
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
  const [only, setOnly] = useState<FoundKind | 'all'>('all');
  // A kind the next word is not found in lets go of the page.
  const kept = groups.some(({kind}) => kind === only) ? only : 'all';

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
        {groups.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.kinds}
            contentContainerStyle={styles.kindsRow}>
            <ChoiceChips<FoundKind | 'all'>
              oneRow
              choices={[
                {key: 'all', label: t('search.everything')},
                ...groups.map(({kind}) => ({key: kind, label: t(GROUP_TITLES[kind])})),
              ]}
              value={kept}
              onChange={setOnly}
            />
          </ScrollView>
        ) : null}
        {groups
          .filter(({kind}) => kept === 'all' || kind === kept)
          .map(group => (
            // Another word starts its lists folded again.
            <Found key={`${group.kind}:${query}`} group={group} query={query} categoryOf={categoryOf} />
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
  // The chips run to the screen's edges, their first one on the gutter; they bring their own space below.
  kinds: {marginHorizontal: -SPACE.lg, marginTop: SPACE.md, marginBottom: -SPACE.lg},
  kindsRow: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.xs},
});
