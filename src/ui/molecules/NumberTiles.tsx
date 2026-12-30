import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Amount} from '../atoms/Amount';
import {PrimaryText} from '../atoms/PrimaryText';
import {useLargeText} from '../hooks/useLargeText';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS, SPACE} from '../globalStyles';

interface NumberTile {
  /** What the figure is ("Usual payment"). */
  label: string;
  figure: string;
}

/** A few plain figures side by side under a page's large one; under each other when the text is large. */
export const NumberTiles: React.FC<{tiles: readonly NumberTile[]; testID?: string}> = ({tiles, testID}) => {
  const colors = useThemeColors();
  const large = useLargeText();
  return tiles.length === 0 ? null : (
    <View testID={testID} style={[styles.row, large && styles.column]}>
      {tiles.map(({label, figure}) => (
        <View
          key={label}
          accessible
          accessibilityLabel={[label, figure].join(', ')}
          style={[styles.tile, large ? undefined : styles.share, {backgroundColor: colors.containerColor}]}>
          <Amount token="barTitle">{figure}</Amount>
          <PrimaryText token="micro" color={colors.secondaryText}>
            {label}
          </PrimaryText>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.sm, marginBottom: SPACE.md},
  column: {flexDirection: 'column'},
  share: {flex: 1},
  tile: {borderRadius: RADIUS.md, paddingHorizontal: SPACE.md, paddingVertical: 10, gap: 2},
});
