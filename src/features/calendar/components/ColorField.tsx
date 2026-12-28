import React, {useCallback} from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {useTranslation} from 'react-i18next';
import {FieldFrame} from '../../../ui/atoms/FieldFrame';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {logRejection} from '../../../platform/errorLog';

/** The colour a block is drawn in, picked from the app's own palette. */
export const ColorField: React.FC<{color: string; onChange: (color: string) => void}> = ({color, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const pick = useCallback(() => {
    Keyboard.dismiss();
    logRejection(
      SheetManager.show('color-picker-sheet', {
        payload: {
          selectedColor: color,
          onSelect: (picked: string) => {
            onChange(picked);
            logRejection(SheetManager.hide('color-picker-sheet'));
          },
        },
      }),
    );
  }, [color, onChange]);
  return (
    <FieldFrame
      label={t('schedule.colour')}
      focused={false}
      testID="block-colour"
      leading={<View style={[styles.swatch, {backgroundColor: color}]} />}
      trailing={<Icon name="chevron-right" size={16} color={colors.secondaryText} />}
      button={{onPress: pick, accessibilityLabel: t('schedule.pickColour')}}>
      <PrimaryText token="body" style={styles.words}>
        {t('schedule.pickColour')}
      </PrimaryText>
    </FieldFrame>
  );
};

const styles = StyleSheet.create({
  swatch: {width: 22, height: 22, borderRadius: 11},
  words: {flex: 1},
});
