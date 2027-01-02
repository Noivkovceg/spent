import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {GrowBar} from '../atoms/GrowBar';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {RowTile} from './Row';
import {useThemeColors} from '../hooks/useThemeColors';
import {SPACE} from '../globalStyles';

interface ShareRowProps {
  /** A category's own icon; left out for time with no category. */
  icon?: string;
  /** A picture in the icon's place (an app's own). */
  tile?: React.ReactNode;
  color: string;
  title: string;
  figure: string;
  /** Under the bar, from the start and at the end. */
  note?: string;
  noteEnd?: string;
  /** More under the notes, and what a screen reader hears of it. */
  under?: {spoken: string; node: React.ReactNode};
  /** Its bar's length beside the longest one, 0 to 1. */
  share: number;
  index: number;
  /** Opens what the figure is made of. */
  onPress?: () => void;
  /** Said of a row that narrows what is under it, in place of opening anything: whether it does now. */
  chosen?: boolean;
}

/** A named figure over a bar of its share: one line of "By category". */
export const ShareRow: React.FC<ShareRowProps> = ({
  icon,
  tile,
  color,
  title,
  figure,
  note,
  noteEnd,
  under,
  share,
  index,
  onPress,
  chosen,
}) => {
  const colors = useThemeColors();
  return (
    <Pressable
      accessible
      accessibilityLabel={[title, figure, note, noteEnd, under?.spoken].filter(Boolean).join(', ')}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={chosen === undefined ? undefined : {selected: chosen}}
      disabled={!onPress}
      onPress={onPress}
      style={({pressed}) => [styles.row, chosen && {backgroundColor: colors.accentSoft}, pressed && styles.pressed]}>
      <RowTile icon={icon ? undefined : 'timer'} dynamicIcon={icon} tint={color} tile={tile} />
      <View style={styles.body}>
        <View style={styles.line}>
          <PrimaryText token="body" weight="medium" style={styles.title}>
            {title}
          </PrimaryText>
          <PrimaryText token="body" weight="semibold" variant="number">
            {figure}
          </PrimaryText>
        </View>
        <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
          <GrowBar direction="along" index={index} share={share} color={color} />
        </View>
        {note || noteEnd ? (
          <View style={styles.line}>
            <PrimaryText token="meta" color={colors.secondaryText} style={styles.title}>
              {note}
            </PrimaryText>
            {noteEnd ? (
              <PrimaryText token="meta" color={colors.secondaryText}>
                {noteEnd}
              </PrimaryText>
            ) : null}
          </View>
        ) : null}
        {under?.node}
      </View>
      {onPress && chosen === undefined ? (
        <View style={styles.open}>
          <Icon name="chevron-right" size={18} color={colors.secondaryText} />
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md},
  body: {flex: 1, gap: 6},
  line: {flexDirection: 'row', justifyContent: 'space-between', columnGap: SPACE.md, flexWrap: 'wrap'},
  title: {flexShrink: 1},
  open: {justifyContent: 'center', marginEnd: -SPACE.xs},
  pressed: {opacity: 0.7},
  track: {height: 8, borderRadius: 6, overflow: 'hidden'},
});
