import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface TwoSidesProps {
  /** An average day with the thing, then one without; null for a side with no days. */
  sides: ReadonlyArray<{key: 'with' | 'without'; label: string; value: number | null}>;
  /** The longest bar on the page, so that several of these can be held against one another. */
  most: number;
  say: (value: number) => string;
}

/** Two bars under each other: days with something and days without it. */
export const TwoSides: React.FC<TwoSidesProps> = ({sides, most, say}) => {
  const colors = useThemeColors();
  return (
    <>
      {sides.map(({key, label, value}) => (
        <View key={key} style={styles.side}>
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.name}>
            {label}
          </PrimaryText>
          <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.round(((value ?? 0) / Math.max(1, most)) * 100)}%`,
                  backgroundColor: key === 'with' ? colors.accent : colors.heat2,
                },
              ]}
            />
          </View>
          <PrimaryText token="meta" weight="semibold" variant="number" style={styles.figure}>
            {value === null ? '–' : say(value)}
          </PrimaryText>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  side: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md},
  name: {width: 104},
  track: {flex: 1, height: 8, borderRadius: 4, overflow: 'hidden'},
  fill: {height: 8, borderRadius: 4},
  figure: {minWidth: 72, textAlign: 'right'},
});
