import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../atoms/Pill';
import {SPACE} from '../globalStyles';

interface ShowAllProps {
  /** How many there are, and how many show before this is pressed. */
  total: number;
  few: number;
  all: boolean;
  onToggle: () => void;
}

/** Under a list that shows its first few: how many there are, and a way to see them. Nothing where all show. */
export const ShowAll: React.FC<ShowAllProps> = ({total, few, all, onToggle}) => {
  const {t} = useTranslation();
  return total > few ? (
    <View style={styles.row}>
      <Pill
        tone="quiet"
        label={all ? t('timeReport.showFewer') : t('timeReport.showAll', {total})}
        onPress={onToggle}
        testID="show-all"
      />
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', marginTop: SPACE.md},
});
