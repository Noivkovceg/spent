import React, {useState} from 'react';
import {Image, StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import type {DiaryPhoto} from '../../../domain/diary';
import {photoUri} from '../../../platform/photoUri';
import {Icon} from '../../../ui/atoms/Icons';
import {gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface PhotoProps {
  photo: DiaryPhoto;
  /** `contain` shows all of it, `cover` fills the place it has. */
  fit?: 'cover' | 'contain';
  style?: StyleProp<ViewStyle>;
}

/** One photo in the place it is given; a plain sign where its file is not on this phone. */
export const Photo: React.FC<PhotoProps> = ({photo, fit = 'cover', style}) => {
  const colors = useThemeColors();
  const [gone, setGone] = useState(false);
  return (
    <View style={[styles.place, gone && {backgroundColor: colors.controlFill}, style]}>
      {gone ? (
        <View style={[gs.flex1, gs.center]}>
          <Icon name="image" size={24} color={colors.secondaryText} />
        </View>
      ) : (
        <Image
          source={{uri: photoUri(photo.name)}}
          // Read no larger than it is shown: a page of cards would otherwise hold every photo whole.
          resizeMethod="resize"
          resizeMode={fit}
          onError={() => setGone(true)}
          style={gs.flex1}
          testID={`photo-${photo.name}`}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({place: {overflow: 'hidden'}});
