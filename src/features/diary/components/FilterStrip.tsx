import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {DiaryColor} from '../../../domain/diary';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useTheme} from '../../../ui/context/ThemeContext';
import {paperOf} from '../../../ui/diaryPapers';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import {PAPER_NAMES} from '../diaryText';

/** What the page is narrowed to: one thing at a time. */
export type Narrowed = {to: 'all'} | {to: 'archive'} | {to: 'label'; label: string} | {to: 'color'; color: DiaryColor};

const ALL: Narrowed = {to: 'all'};
const keyOf = (narrowed: Narrowed): string =>
  narrowed.to === 'label'
    ? `label ${narrowed.label}`
    : narrowed.to === 'color'
      ? `color ${narrowed.color}`
      : narrowed.to;

interface FilterStripProps {
  labels: readonly string[];
  /** The papers in use. */
  colors: readonly DiaryColor[];
  hasArchive: boolean;
  value: Narrowed;
  onChange: (value: Narrowed) => void;
}

/** The labels, the papers and the archive, side by side; a second tap on one shows everything again. */
export const FilterStrip: React.FC<FilterStripProps> = ({labels, colors: papers, hasArchive, value, onChange}) => {
  const {t} = useTranslation();
  const {colors, isDark} = useTheme();
  const choices: Array<{narrowed: Narrowed; label: string}> = [
    {narrowed: ALL, label: t('diary.all')},
    ...labels.map(label => ({narrowed: {to: 'label' as const, label}, label})),
    ...papers.map(color => ({narrowed: {to: 'color' as const, color}, label: t(PAPER_NAMES[color])})),
    ...(hasArchive ? [{narrowed: {to: 'archive' as const}, label: t('diary.archiveTitle')}] : []),
  ];
  if (choices.length === 1) {
    return null;
  }
  const chosen = keyOf(value);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.strip}
      contentContainerStyle={styles.row}>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {choices.map(({narrowed, label}) => {
          const key = keyOf(narrowed);
          const on = key === chosen;
          const paper = narrowed.to === 'color' ? paperOf(narrowed.color, isDark) : null;
          return (
            <Pressable
              key={key}
              onPress={() => onChange(on ? ALL : narrowed)}
              accessibilityRole="radio"
              accessibilityState={{checked: on}}
              accessibilityLabel={label}
              hitSlop={SLOP}
              style={[
                paper ? styles.paper : styles.chip,
                paper
                  ? {backgroundColor: paper, borderColor: on ? colors.primaryText : colors.inputBorder}
                  : {backgroundColor: on ? colors.accent : colors.controlFill},
                paper && on ? styles.paperOn : undefined,
              ]}>
              {paper ? null : (
                <PrimaryText token="meta" weight="semibold" color={on ? colors.onAccent : colors.secondaryText}>
                  {label}
                </PrimaryText>
              )}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
};

/** 40 to look at, 48 to touch. */
const SLOP = {top: 4, bottom: 4, left: 4, right: 4};

const styles = StyleSheet.create({
  // The chips run to the screen's edges, their first one on the gutter.
  strip: {marginHorizontal: -SPACE.lg, marginTop: SPACE.sm},
  row: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.xs},
  group: {flexDirection: 'row', gap: SPACE.sm},
  chip: {minHeight: 40, justifyContent: 'center', borderRadius: RADIUS.full, paddingHorizontal: 14},
  paper: {width: 40, height: 40, borderRadius: RADIUS.full, borderWidth: 1},
  paperOn: {borderWidth: 3},
});
