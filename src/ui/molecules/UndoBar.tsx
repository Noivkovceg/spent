import React, {memo} from 'react';
import {StyleSheet, TouchableOpacity} from 'react-native';
import Animated from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import type {UndoBarProps} from '../context/UndoContext';
import {gs} from '../globalStyles';
import {RISE, SINK} from '../motion';

/**
 * "Deleted 'Zepto' ₹223 · Undo" (R2, owner ruling D-N): the undo host's
 * strip, over the bottom of whichever screen the user is on, so a delete made
 * on an edit screen is undone from the list it returned to (R5).
 */
export const UndoBar: React.FC<UndoBarProps> = memo(({message, undoLabel, undoText, onUndo, bottom, onHeight}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <Animated.View
      entering={RISE}
      exiting={SINK}
      testID="undo-card"
      pointerEvents="box-none"
      onLayout={onHeight ? event => onHeight(event.nativeEvent.layout.height) : undefined}
      style={[
        gs.absolute,
        gs.roundedFull,
        gs.rowBetweenCenter,
        gs.gap8,
        gs.px14,
        gs.py10,
        styles.bar,
        // Not the cards' own colour: over them it must be seen to be another thing.
        {bottom, backgroundColor: colors.controlFill},
      ]}>
      {/* One line: a long title ends in "…", the amount it names stays in the Undo label. */}
      <PrimaryText token="meta" color={colors.primaryText} numberOfLines={1} style={gs.flexShrink}>
        {message}
      </PrimaryText>
      <TouchableOpacity
        onPress={onUndo}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={undoLabel}
        hitSlop={UNDO_HIT_SLOP}
        style={[gs.px14, gs.roundedFull, styles.undo, {backgroundColor: colors.accent}]}>
        <PrimaryText token="meta" weight="semibold" color={colors.onAccent}>
          {undoText ?? t('common.undo')}
        </PrimaryText>
      </TouchableOpacity>
    </Animated.View>
  );
});

UndoBar.displayName = 'UndoBar';

// Drawn at least 36 pt tall (it grows with large text, E-11); the slop keeps the 44 pt target (M30).
const UNDO_HIT_SLOP = {top: 6, bottom: 6, left: 8, right: 8};

const styles = StyleSheet.create({
  bar: {left: 16, right: 16, elevation: 6},
  undo: {minHeight: 36, paddingVertical: 4, justifyContent: 'center'},
});
