import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {ACCENTS, ACCENT_NAMES, type AccentName} from '../../../ui/accents';
import {MIN_TOUCH, RADIUS} from '../../../ui/globalStyles';

interface ReadyAccentsProps {
  theme: 'light' | 'dark';
  chosen: AccentName | null;
  onPick: (name: AccentName) => void;
}

/** The eight accents Spent comes with, for a pick without the palette. */
export const ReadyAccents: React.FC<ReadyAccentsProps> = ({theme, chosen, onPick}) => {
  const {t} = useTranslation();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {ACCENT_NAMES.map(name => {
        const roles = ACCENTS[name][theme];
        return (
          <Pressable
            key={name}
            onPress={() => onPick(name)}
            accessibilityRole="radio"
            accessibilityState={{checked: name === chosen}}
            accessibilityLabel={t(`settings.accents.${name}`)}
            testID={`accent-${name}`}
            style={({pressed}) => [styles.touch, pressed && styles.pressed]}>
            <View style={[styles.swatch, {backgroundColor: roles.accent}]}>
              {name === chosen ? <Icon name="check" size={18} color={roles.onAccent} strokeWidth={2.5} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  touch: {width: '12.5%', minWidth: 40, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center'},
  swatch: {width: 32, height: 32, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: 0.7},
});
