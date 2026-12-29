import React, {useCallback, useMemo, useState} from 'react';
import {FlatList, StyleSheet, View, useWindowDimensions, type ListRenderItem} from 'react-native';
import {useTranslation} from 'react-i18next';
import Animated from 'react-native-reanimated';
import {arrangeDiary, DIARY_COLORS, labelsOf, type DiaryEntry} from '../../../../domain/diary';
import {periodFor} from '../../../../domain/period';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {AddFab} from '../../../../ui/atoms/AddFab';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {APPEAR, MAKE_ROOM} from '../../../../ui/motion';
import {useFabScroll} from '../../../../ui/hooks/useFabScroll';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import {EntryCard} from '../../components/EntryCard';
import {FilterStrip, type Narrowed} from '../../components/FilterStrip';
import {columnsThatFit, inColumns} from '../../diaryColumns';
import {diaryViewPreference} from '../../diaryView';
import {useDiary} from '../../hooks/useDiary';
import {useEntryActions} from '../../hooks/useEntryActions';

type Line = {key: string; heading: string} | {key: string; entries: readonly DiaryEntry[]};

/** Cards laid out together: a month with hundreds of entries is not drawn all at once. */
const TOGETHER = 24;

const openEntry = (entry: DiaryEntry) => navigate('DiaryEntryScreen', {entryId: entry.id});
const write = () => navigate('DiaryEntryScreen', {});

/** The diary: what was written, month by month, as notes on a wall. */
export const DiaryScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {width, fontScale} = useWindowDimensions();
  const entries = useDiary();
  const {remove, actionsFor} = useEntryActions();
  const view = usePreference(diaryViewPreference);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Narrowed>({to: 'all'});
  const {fabAway, onScroll, scrollEventThrottle} = useFabScroll();

  const labels = useMemo(() => labelsOf(entries ?? []), [entries]);
  const papers = useMemo(
    () => DIARY_COLORS.filter(color => color !== '' && entries?.some(entry => entry.color === color)),
    [entries],
  );
  const hasArchive = entries?.some(({archivedAt}) => archivedAt !== null) ?? false;
  // The last entry with a label or a paper takes it along: the page shows everything again.
  const narrowed: Narrowed =
    (chosen.to === 'label' && !labels.includes(chosen.label)) ||
    (chosen.to === 'color' && !papers.includes(chosen.color)) ||
    (chosen.to === 'archive' && !hasArchive)
      ? {to: 'all'}
      : chosen;
  const page = arrangeDiary(entries ?? [], {
    archived: narrowed.to === 'archive',
    query,
    label: narrowed.to === 'label' ? narrowed.label : null,
    color: narrowed.to === 'color' ? narrowed.color : null,
  });

  const lines: Line[] = [];
  const put = (key: string, heading: string, of: readonly DiaryEntry[]) => {
    if (of.length === 0) {
      return;
    }
    lines.push({key, heading});
    for (let at = 0; at < of.length; at += TOGETHER) {
      lines.push({key: `${key} ${at}`, entries: of.slice(at, at + TOGETHER)});
    }
  };
  put('pinned', t('diary.pinned'), page.pinned);
  page.months.forEach(({month, entries: written}) =>
    put(month, formatDisplayDate(periodFor(month).start, 'monthYearLong'), written),
  );

  const columns = view === 'list' ? 1 : columnsThatFit(width - 2 * SPACE.lg, fontScale);
  const renderLine: ListRenderItem<Line> = useCallback(
    ({item}) =>
      'heading' in item ? (
        <SectionHeader title={item.heading} />
      ) : (
        <View style={styles.columns}>
          {inColumns(item.entries, columns).map((column, i) => (
            <View key={i} style={styles.column}>
              {column.map(entry => (
                <Animated.View key={entry.id} layout={MAKE_ROOM} entering={APPEAR}>
                  <EntryCard entry={entry} onOpen={openEntry} onDelete={remove} actionsFor={actionsFor} />
                </Animated.View>
              ))}
            </View>
          ))}
        </View>
      ),
    [actionsFor, columns, remove],
  );

  const isEmpty = entries !== null && entries.length === 0;
  return (
    <>
      <PrimaryView colors={colors} useBottomPadding={false}>
        <AppBar
          variant="pushed"
          title={t('diary.title')}
          onBack={goBack}
          trailing={
            isEmpty ? undefined : (
              <IconButton
                icon={view === 'cards' ? 'list' : 'layout-grid'}
                accessibilityLabel={view === 'cards' ? t('diary.showList') : t('diary.showCards')}
                onPress={() => diaryViewPreference.set(view === 'cards' ? 'list' : 'cards')}
                testID="diary-view"
              />
            )
          }
        />
        <FlatList
          data={lines}
          keyExtractor={line => line.key}
          renderItem={renderLine}
          initialNumToRender={6}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.end}
          testID="diary-list"
          ListHeaderComponent={
            isEmpty ? undefined : (
              <View>
                <CustomInput
                  colors={colors}
                  input={query}
                  setInput={setQuery}
                  placeholder={t('diary.searchPlaceholder')}
                  leading="search"
                  returnKeyType="search"
                  testID="diary-search"
                />
                <FilterStrip
                  labels={labels}
                  colors={papers}
                  hasArchive={hasArchive}
                  value={narrowed}
                  onChange={setChosen}
                />
              </View>
            )
          }
          ListEmptyComponent={
            entries === null ? undefined : (
              <View style={styles.empty}>
                {isEmpty ? (
                  <PrimaryText token="barTitle" accessibilityRole="header" style={gs.textCenter}>
                    {t('diary.emptyTitle')}
                  </PrimaryText>
                ) : null}
                <PrimaryText token="body" color={colors.secondaryText} style={gs.textCenter}>
                  {isEmpty ? t('diary.emptyBody') : t('diary.nothingFound')}
                </PrimaryText>
              </View>
            )
          }
        />
      </PrimaryView>
      <AddFab
        kind="note"
        onPress={write}
        label={t('diary.write')}
        colors={colors}
        scrolledAway={fabAway}
        aboveSafeArea
      />
    </>
  );
};

const styles = StyleSheet.create({
  columns: {flexDirection: 'row', gap: SPACE.sm},
  column: {flex: 1, gap: SPACE.sm},
  end: {paddingBottom: 120},
  empty: {paddingTop: SPACE.xxl, paddingHorizontal: SPACE.lg, gap: SPACE.sm},
});
