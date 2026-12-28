import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {SheetManager, SheetProps} from 'react-native-actions-sheet';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Icon} from '../../../ui/atoms/Icons';
import {ACCENTS, ACCENT_NAMES} from '../../../ui/accents';
import {useTheme} from '../../../ui/context/ThemeContext';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';

/**
 * The accent colour (Spent, stage 1). A tap recolours the app at once, behind the sheet too, and the
 * sheet stays open: colours are chosen by trying a few.
 */
export const AccentPickerSheet: React.FC<SheetProps<'accent-picker-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const {colors, resolvedTheme, accent, setAccent} = useTheme();
  const close = () => {
    void SheetManager.hide(props.sheetId);
  };

  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{title: t('sheets.selectAccent'), showCloseButton: true, onClosePress: close}}
      gestureEnabled>
      <View style={[gs.px16, gs.pb10]}>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {ACCENT_NAMES.map(name => {
            const roles = ACCENTS[name][resolvedTheme];
            const chosen = name === accent;
            return (
              <Pressable
                key={name}
                onPress={() => setAccent(name)}
                accessibilityRole="radio"
                accessibilityState={{checked: chosen}}
                accessibilityLabel={t(`settings.accents.${name}`)}
                testID={`accent-${name}`}
                style={({pressed}) => [styles.choice, pressed && styles.pressed]}>
                <View style={[styles.ring, {borderColor: chosen ? roles.accent : colors.containerColor}]}>
                  <View style={[styles.swatch, {backgroundColor: roles.accent}]}>
                    {chosen ? <Icon name="check" size={22} color={roles.onAccent} strokeWidth={2.5} /> : null}
                  </View>
                </View>
                <PrimaryText
                  token="micro"
                  weight={chosen ? 'semibold' : 'medium'}
                  color={chosen ? colors.primaryText : colors.secondaryText}>
                  {t(`settings.accents.${name}`)}
                </PrimaryText>
              </Pressable>
            );
          })}
        </View>
        <PrimaryButton onPress={close} colors={colors} buttonTitle={t('common.done')} />
      </View>
    </CustomBottomSheet>
  );
});

const SWATCH = 46;

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap', paddingBottom: SPACE.lg, rowGap: SPACE.md},
  choice: {width: '25%', alignItems: 'center', gap: 6, paddingVertical: SPACE.xs},
  ring: {padding: 3, borderWidth: 2.5, borderRadius: RADIUS.full},
  swatch: {width: SWATCH, height: SWATCH, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: 0.7},
});
