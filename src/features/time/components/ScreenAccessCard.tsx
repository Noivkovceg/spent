import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface ScreenAccessCardProps {
  /** It was allowed once, and no longer is: what was read is still here. */
  lost: boolean;
  onOpen: () => void;
}

/** What Spent would read, what it cannot, and where to allow it: only the phone's own page can. */
export const ScreenAccessCard: React.FC<ScreenAccessCardProps> = ({lost, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]} testID="screen-access">
      <PrimaryText token="barTitle" accessibilityRole="header">
        {lost ? t('screenTime.lostTitle') : t('screenTime.askTitle')}
      </PrimaryText>
      <PrimaryText token="body" color={colors.secondaryText}>
        {lost ? t('screenTime.lostBody') : t('screenTime.askBody')}
      </PrimaryText>
      {lost ? null : <PrimaryText token="body">{t('screenTime.askHow')}</PrimaryText>}
      <PrimaryButton colors={colors} buttonTitle={t('screenTime.askButton')} onPress={onOpen} />
    </View>
  );
};

const styles = StyleSheet.create({card: {padding: SPACE.lg, gap: SPACE.md, marginBottom: SPACE.md}});
