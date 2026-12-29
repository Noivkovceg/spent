import React from 'react';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import Animated, {LayoutAnimationConfig} from 'react-native-reanimated';
import {useThemeColors} from '../hooks/useThemeColors';
import {gs} from '../globalStyles';
import {APPEAR, MAKE_ROOM, VANISH} from '../motion';
import {SectionHeader} from './SectionHeader';
import {RowInsetContext} from '../rowInset';

interface ListSectionProps {
  /** The small heading over the card. Left out: a card with no heading. */
  title?: string;
  /** A figure beside the heading: the group's subtotal. */
  trailing?: string;
  /** The trailing figure's own colour (red for what is owed, green for what is yours); the heading's when left out. */
  trailingColor?: string;
  /** 'attention': the heading is amber, for a group the user has to act on (SectionHeader). */
  tone?: 'default' | 'attention';
  /** Rows glide when one comes, goes or changes its place: for short lists that change under the finger. */
  moves?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * A group of rows in one card, with dividers between them and a small
 * heading over it: the list shape Settings always had, shared so every
 * screen's lists read the same (UX revamp v2, rule "lists are grouped cards").
 * Falsy children are skipped, so `{cond ? <Row/> : null}` leaves no divider.
 */
export const ListSection: React.FC<ListSectionProps> = ({
  title,
  trailing,
  trailingColor,
  tone = 'default',
  moves = false,
  children,
  style,
}) => {
  const colors = useThemeColors();
  const rows = React.Children.toArray(children);
  if (rows.length === 0) {
    return null;
  }
  return (
    <View style={style}>
      {title ? <SectionHeader title={title} trailing={trailing} trailingColor={trailingColor} tone={tone} /> : null}
      <Animated.View
        layout={moves ? MAKE_ROOM : undefined}
        style={[gs.roundedCard, gs.overflowHidden, {backgroundColor: colors.containerColor}]}>
        {/* A card: its rows are inset, also inside a form's body (RowInsetContext). */}
        <RowInsetContext.Provider value={true}>
          <LayoutAnimationConfig skipEntering skipExiting>
            {rows.map((row, index) => {
              const key = React.isValidElement(row) && row.key !== null ? row.key : index;
              const line = (
                <>
                  {index > 0 ? <View style={[gs.mx16, styles.divider, {backgroundColor: colors.divider}]} /> : null}
                  {row}
                </>
              );
              return moves ? (
                <Animated.View key={key} layout={MAKE_ROOM} entering={APPEAR} exiting={VANISH}>
                  {line}
                </Animated.View>
              ) : (
                <React.Fragment key={key}>{line}</React.Fragment>
              );
            })}
          </LayoutAnimationConfig>
        </RowInsetContext.Provider>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  divider: {height: 1},
});
