import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {SPACE} from '../../../ui/globalStyles';
import {navigate} from '../../../platform/navigationUtils';

/** Over a week nobody has planned yet: the way to a plan. Afterwards the button beside the views is enough. */
export const SetUpWeek: React.FC = () => {
  const {t} = useTranslation();
  return (
    <View style={styles.row}>
      <Pill
        tone="quiet"
        icon="layers"
        label={t('schedule.setUpWeek')}
        onPress={() => navigate('WeekPlanScreen')}
        testID="set-up-week"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', marginHorizontal: SPACE.lg, marginBottom: SPACE.md},
});
