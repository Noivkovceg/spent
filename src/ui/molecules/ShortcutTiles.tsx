import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Icon} from '../atoms/Icons';
import type {IconName} from '../atoms/IconRegistry';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {useLargeText} from '../hooks/useLargeText';
import {RADIUS, SPACE} from '../globalStyles';

export interface Shortcut {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
}

/** A row of white tiles, each an icon and a word: the ways out of a tab to the pages under it. */
export const ShortcutTiles: React.FC<{shortcuts: readonly Shortcut[]}> = ({shortcuts}) => {
  const colors = useThemeColors();
  // At large text four words do not fit side by side: the tiles stand two to a line.
  const wraps = useLargeText();
  return (
    <View style={[styles.row, wraps && styles.wrap]}>
      {shortcuts.map(shortcut => (
        <Pressable
          key={shortcut.key}
          onPress={shortcut.onPress}
          accessibilityRole="button"
          accessibilityLabel={shortcut.label}
          testID={`shortcut-${shortcut.key}`}
          style={({pressed}) => [
            styles.tile,
            wraps ? styles.half : styles.share,
            {backgroundColor: colors.containerColor},
            pressed && styles.pressed,
          ]}>
          <View style={[styles.glyph, {backgroundColor: colors.accentSoft}]}>
            <Icon name={shortcut.icon} size={20} color={colors.onAccentSoft} />
          </View>
          <PrimaryText
            token="micro"
            weight="semibold"
            numberOfLines={wraps ? undefined : 1}
            adjustsFontSizeToFit={!wraps}
            style={styles.label}>
            {shortcut.label}
          </PrimaryText>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.sm},
  wrap: {flexWrap: 'wrap'},
  tile: {
    alignItems: 'center',
    gap: SPACE.sm,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.xs,
    borderRadius: RADIUS.card,
  },
  share: {flex: 1},
  half: {flexBasis: '48%', flexGrow: 1},
  glyph: {width: 40, height: 40, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center'},
  label: {textAlign: 'center'},
  pressed: {opacity: 0.7},
});
