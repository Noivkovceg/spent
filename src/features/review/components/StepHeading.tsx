import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';

interface StepHeadingProps {
  /** Its place in the review; left out once the review is finished and there are no steps any more. */
  step?: number;
  /** Something was written or chosen here: a tick stands in the number's place. */
  done?: boolean;
  title: string;
  /** One quiet sentence: what this part is for. */
  hint?: string;
}

/** The heading of one part of the review, numbered while there is a way to go. */
export const StepHeading: React.FC<StepHeadingProps> = ({step, done = false, title, hint}) => {
  const colors = useThemeColors();
  return (
    <View style={styles.heading}>
      {step === undefined ? null : (
        <View
          importantForAccessibility="no-hide-descendants"
          style={[styles.number, gs.center, {backgroundColor: colors.accentSoft}]}>
          {done ? (
            <Icon name="check" size={16} color={colors.onAccentSoft} strokeWidth={3} />
          ) : (
            <PrimaryText token="meta" weight="bold" color={colors.onAccentSoft} maxFontSizeMultiplier={1.3}>
              {String(step)}
            </PrimaryText>
          )}
        </View>
      )}
      <View style={gs.flex1}>
        <PrimaryText token="barTitle" accessibilityRole="header">
          {title}
        </PrimaryText>
        {hint ? (
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.hint}>
            {hint}
          </PrimaryText>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  heading: {flexDirection: 'row', gap: SPACE.md, marginTop: SPACE.xl, marginBottom: SPACE.md},
  number: {width: 28, height: 28, borderRadius: RADIUS.full},
  hint: {marginTop: 2},
});
