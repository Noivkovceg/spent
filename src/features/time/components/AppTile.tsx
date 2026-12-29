import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RowTile} from '../../../ui/molecules/Row';

/** An app's own icon in a row's tile; a phone for one that has none (it was removed). */
export const AppTile: React.FC<{icon: string | null | undefined}> = ({icon}) => {
  const colors = useThemeColors();
  return icon ? (
    <View style={styles.place}>
      <Image source={{uri: icon}} style={styles.icon} accessible={false} />
    </View>
  ) : (
    <RowTile icon="smartphone" tint={colors.accent} />
  );
};

const styles = StyleSheet.create({
  place: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center'},
  icon: {width: 32, height: 32},
});
