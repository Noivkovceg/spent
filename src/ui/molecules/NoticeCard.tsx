import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../atoms/PrimaryText';
import type {IconName} from '../atoms/IconRegistry';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../globalStyles';
import {RowTile} from './Row';

interface NoticeCardProps {
  icon: IconName;
  title: string;
  body: string;
  testID?: string;
  /** The answers to it, as pills. */
  children: React.ReactNode;
}

/** A card on Today that says one thing once and asks for an answer: no backup yet, a newer Spent. */
export const NoticeCard: React.FC<NoticeCardProps> = ({icon, title, body, testID, children}) => {
  const colors = useThemeColors();
  return (
    <View testID={testID} style={[styles.card, {backgroundColor: colors.containerColor}]}>
      <RowTile icon={icon} tint={colors.accent} />
      <View style={gs.flex1}>
        <PrimaryText token="body" weight="semibold" accessibilityRole="header">
          {title}
        </PrimaryText>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.body}>
          {body}
        </PrimaryText>
        <View style={styles.answers}>{children}</View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {flexDirection: 'row', gap: SPACE.md, borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.lg},
  body: {marginTop: 2},
  // 12 between two lines of pills keeps their 48 targets apart.
  answers: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, marginTop: SPACE.md},
});
