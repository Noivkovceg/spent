import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {SPACE} from '../globalStyles';
import {useThemeColors} from '../hooks/useThemeColors';

interface OpenRowProps {
  /** What was picked in the chart above ("Every Monday"), or what opens. */
  label: string;
  figure?: string;
  onPress: () => void;
  testID?: string;
}

/** Under a chart: the part of it that was tapped, with its figure, and the way to everything behind it. */
export const OpenRow: React.FC<OpenRowProps> = ({label, figure, onPress, testID = 'open-row'}) => {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, figure].filter(Boolean).join(', ')}
      testID={testID}
      style={({pressed}) => [styles.row, {backgroundColor: colors.accentSoft}, pressed && styles.pressed]}>
      <PrimaryText token="meta" weight="semibold" color={colors.onAccentSoft} style={styles.label}>
        {label}
      </PrimaryText>
      {figure ? (
        <PrimaryText token="meta" weight="semibold" variant="number" color={colors.onAccentSoft}>
          {figure}
        </PrimaryText>
      ) : null}
      <Icon name="chevron-right" size={18} color={colors.onAccentSoft} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 48,
    marginTop: SPACE.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: 14,
  },
  label: {flex: 1},
  pressed: {opacity: 0.7},
});
