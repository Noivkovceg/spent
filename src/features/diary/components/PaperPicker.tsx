import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DIARY_COLORS, type DiaryColor} from '../../../domain/diary';
import {Icon} from '../../../ui/atoms/Icons';
import {useTheme} from '../../../ui/context/ThemeContext';
import {paperOf} from '../../../ui/diaryPapers';
import {MIN_TOUCH, RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {PAPER_NAMES} from '../diaryText';

/** The papers an entry can be written on, in one line over the tools. */
export const PaperPicker: React.FC<{value: DiaryColor; onChange: (color: DiaryColor) => void}> = ({
  value,
  onChange,
}) => {
  const {t} = useTranslation();
  const {colors, isDark} = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View accessibilityRole="radiogroup" style={styles.row}>
        {DIARY_COLORS.map(color => (
          <Pressable
            key={color}
            onPress={() => onChange(color)}
            accessibilityRole="radio"
            accessibilityState={{checked: color === value}}
            accessibilityLabel={t(PAPER_NAMES[color])}
            testID={`paper-${color || 'plain'}`}
            style={gs.minTouchBox}>
            <View
              style={[
                gs.center,
                styles.paper,
                {
                  backgroundColor: paperOf(color, isDark) ?? colors.containerColor,
                  borderColor: color === value ? colors.primaryText : colors.inputBorder,
                },
                color === value ? styles.on : undefined,
              ]}>
              {color === value ? <Icon name="check" size={18} color={colors.primaryText} /> : null}
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: SPACE.xs, minHeight: MIN_TOUCH},
  paper: {width: 36, height: 36, borderRadius: RADIUS.full, borderWidth: 1},
  on: {borderWidth: 2},
});
