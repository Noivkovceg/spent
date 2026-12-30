import React from 'react';
import {Image, View} from 'react-native';
import {Icon} from './Icons';
import {useThemeColors} from '../hooks/useThemeColors';

/** An app's own icon, small; a phone for one that has none (it was removed). */
export const AppIcon: React.FC<{icon: string | null | undefined; size: number}> = ({icon, size}) => {
  const colors = useThemeColors();
  return (
    <View style={{width: size, height: size}}>
      {icon ? (
        <Image source={{uri: icon}} style={{width: size, height: size}} accessible={false} />
      ) : (
        <Icon name="smartphone" size={size} color={colors.secondaryText} />
      )}
    </View>
  );
};
