import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';

/** One question of a form under its quiet heading. */
export const FormPart: React.FC<{label: string; children: React.ReactNode}> = ({label, children}) => {
  const colors = useThemeColors();
  return (
    <View style={styles.part}>
      <PrimaryText token="meta" color={colors.secondaryText} style={styles.label}>
        {label}
      </PrimaryText>
      {children}
    </View>
  );
};

interface MorePartsProps<K> {
  parts: ReadonlyArray<{key: K; label: string; icon: IconName}>;
  onOpen: (key: K) => void;
}

/** What else can be said, as small buttons: the form stays short until one is wanted. */
export const MoreParts = <K extends string>({parts, onOpen}: MorePartsProps<K>) =>
  parts.length === 0 ? null : (
    <View style={styles.more}>
      {parts.map(({key, label, icon}) => (
        <Pill key={key} tone="quiet" icon={icon} label={label} onPress={() => onOpen(key)} testID={`add-${key}`} />
      ))}
    </View>
  );

const styles = StyleSheet.create({
  part: {marginTop: SPACE.md},
  label: {marginBottom: 6},
  // 12 between the lines keeps the pills' 48 targets apart.
  more: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, marginTop: SPACE.xl},
});
