import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {RowTile} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {useBackupReminder} from '../hooks/useBackupReminder';

/** On Today, while there is no backup: that the records are only here. Two answers, and it is quiet again. */
export const BackupReminder: React.FC<{onTurnOn: () => void}> = ({onTurnOn}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {shown, notNow} = useBackupReminder();
  if (!shown) {
    return null;
  }
  return (
    <View testID="backup-reminder" style={[styles.card, {backgroundColor: colors.containerColor}]}>
      <RowTile icon="smartphone" tint={colors.accent} />
      <View style={gs.flex1}>
        <PrimaryText token="body" weight="semibold" accessibilityRole="header">
          {t('autoBackup.reminder')}
        </PrimaryText>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.body}>
          {t('autoBackup.reminderBody')}
        </PrimaryText>
        <View style={styles.answers}>
          <Pill tone="quiet" icon="shield-check" label={t('autoBackup.turnOn')} onPress={onTurnOn} />
          <Pill tone="quiet" label={t('autoBackup.notNow')} onPress={notNow} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {flexDirection: 'row', gap: SPACE.md, borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.lg},
  body: {marginTop: 2},
  // 12 between two lines of pills keeps their 48 targets apart.
  answers: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, marginTop: SPACE.md},
});
