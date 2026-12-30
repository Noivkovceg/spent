import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Amount} from '../atoms/Amount';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {useLargeText} from '../hooks/useLargeText';
import {useThemeColors} from '../hooks/useThemeColors';
import {RADIUS, SPACE} from '../globalStyles';

interface NumberTile {
  /** What the figure is ("Usual payment"). */
  label: string;
  figure: string;
  /** Opens what is behind it. */
  onPress?: () => void;
}

/** A few plain figures side by side under a page's large one; under each other when the text is large. */
export const NumberTiles: React.FC<{tiles: readonly NumberTile[]; testID?: string}> = ({tiles, testID}) => {
  const colors = useThemeColors();
  const large = useLargeText();
  return tiles.length === 0 ? null : (
    <View testID={testID} style={[styles.row, large && styles.column]}>
      {tiles.map(({label, figure, onPress}) => (
        <Pressable
          key={label}
          accessible
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={[label, figure].join(', ')}
          disabled={!onPress}
          onPress={onPress}
          style={({pressed}) => [
            styles.tile,
            large ? undefined : styles.share,
            {backgroundColor: colors.containerColor},
            pressed && styles.pressed,
          ]}>
          <Amount token="barTitle">{figure}</Amount>
          <View style={styles.name}>
            <PrimaryText token="micro" color={colors.secondaryText} style={styles.words}>
              {label}
            </PrimaryText>
            {onPress ? <Icon name="chevron-right" size={14} color={colors.secondaryText} /> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.sm, marginBottom: SPACE.md},
  column: {flexDirection: 'column'},
  share: {flex: 1},
  tile: {borderRadius: RADIUS.md, paddingHorizontal: SPACE.md, paddingVertical: 10, gap: 2},
  name: {flexDirection: 'row', alignItems: 'flex-end', gap: 2, flexGrow: 1},
  words: {flex: 1},
  pressed: {opacity: 0.7},
});
