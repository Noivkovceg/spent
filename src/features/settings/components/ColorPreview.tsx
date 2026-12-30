import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import type {ThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';

/** A small page of the app in the colours being picked: it follows the finger before the app does. */
export const ColorPreview: React.FC<{colors: ThemeColors}> = ({colors}) => {
  const {t} = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('colors.preview')}
      testID="color-preview"
      style={[styles.page, {backgroundColor: colors.primaryBackground, borderColor: colors.divider}]}>
      <View style={[styles.hero, {backgroundColor: colors.hero}]}>
        <PrimaryText token="meta" color={colors.onHeroQuiet}>
          {t('colors.slots.hero')}
        </PrimaryText>
        <View style={[styles.mark, {backgroundColor: colors.heroAccent}]} />
      </View>
      <View style={[styles.card, {backgroundColor: colors.containerColor}]}>
        <PrimaryText token="body" weight="semibold" color={colors.primaryText}>
          {t('colors.slots.text')}
        </PrimaryText>
        <PrimaryText token="meta" color={colors.secondaryText}>
          {t('colors.second')}
        </PrimaryText>
        <View style={styles.buttons}>
          <View style={[styles.button, {backgroundColor: colors.accent}]}>
            <PrimaryText token="meta" weight="semibold" color={colors.onAccent}>
              {t('colors.slots.accent')}
            </PrimaryText>
          </View>
          <View style={[styles.button, {backgroundColor: colors.controlFill}]}>
            <PrimaryText token="meta" weight="medium" color={colors.primaryText}>
              {t('colors.slots.quiet')}
            </PrimaryText>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {borderRadius: RADIUS.card, borderWidth: 1, padding: SPACE.md, gap: SPACE.sm},
  hero: {
    ...gs.rowBetweenCenter,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
  },
  mark: {width: 72, height: 8, borderRadius: RADIUS.full},
  card: {borderRadius: RADIUS.md, padding: SPACE.md},
  buttons: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.sm},
  button: {borderRadius: RADIUS.full, paddingHorizontal: SPACE.md, paddingVertical: 6},
});
