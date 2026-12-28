import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {Icon} from '../../../ui/atoms/Icons';
import {READY_HABITS} from '../readyHabits';
import {useHabitWords} from '../hooks/useHabitWords';

interface HabitsEmptyProps {
  onAdd: () => void;
  onImport: () => void;
  onTake: (ready: (typeof READY_HABITS)[number]) => void;
}

/** Before the first habit: what this page is for, a few ready ones, and the two ways to begin. */
export const HabitsEmpty: React.FC<HabitsEmptyProps> = ({onAdd, onImport, onTake}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {rhythm} = useHabitWords();
  return (
    <View testID="habits-empty">
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <PrimaryText token="barTitle">{t('habits.emptyTitle')}</PrimaryText>
        <PrimaryText token="body" color={colors.secondaryText} style={styles.body}>
          {t('habits.emptyBody')}
        </PrimaryText>
        <PrimaryButton onPress={onAdd} colors={colors} buttonTitle={t('habits.add')} icon="plus" />
      </View>
      <ListSection title={t('habits.readyHeading')}>
        {READY_HABITS.map(ready => (
          <Row
            key={ready.key}
            icon={ready.icon}
            tint={ready.color}
            title={t(ready.title)}
            subtitle={rhythm({
              kind: 'yesNo',
              target: 1,
              targetKind: 'atLeast',
              times: 1,
              perDays: 1,
              unit: ready.unit ? t(ready.unit) : '',
              ...ready.fields,
            })}
            trailing={<Icon name="plus" size={20} color={colors.accent} />}
            chevron={false}
            onPress={() => onTake(ready)}
            accessibilityHint={t('habits.readyHint')}
            testID={`ready-${ready.key}`}
          />
        ))}
      </ListSection>
      <ListSection style={styles.import}>
        <Row
          icon="download"
          title={t('habits.import')}
          subtitle={t('habits.importHint')}
          subtitleWraps
          onPress={onImport}
          testID="habits-import"
        />
      </ListSection>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg},
  body: {marginTop: SPACE.xs, marginBottom: SPACE.lg},
  import: {marginTop: SPACE.lg},
});
