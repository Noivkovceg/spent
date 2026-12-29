import React from 'react';
import {Pressable, ScrollView, StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';
import Animated, {FadeIn, FadeOut, LinearTransition, ReduceMotion} from 'react-native-reanimated';
import type {DiaryPhoto} from '../../../domain/diary';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import {shapeOf} from '../photoShapes';
import {Photo} from './Photo';

interface PhotoStripProps {
  photos: readonly DiaryPhoto[];
  /** Small while the words are being written: the keyboard leaves little room. */
  small: boolean;
  onOpen: (index: number) => void;
}

const TALL = 176;
const SMALL = 72;
const MOVE_MS = 200;

/** An entry's photos in a row over its words. A tap shows one whole. */
export const PhotoStrip: React.FC<PhotoStripProps> = ({photos, small, onOpen}) => {
  const {t} = useTranslation();
  const height = small ? SMALL : TALL;
  if (photos.length === 0) {
    return null;
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.strip}
      contentContainerStyle={styles.row}>
      {photos.map((photo, i) => (
        <Animated.View
          key={photo.name}
          entering={FadeIn.duration(MOVE_MS).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(MOVE_MS).reduceMotion(ReduceMotion.System)}
          layout={LinearTransition.duration(MOVE_MS).reduceMotion(ReduceMotion.System)}>
          <Pressable
            onPress={() => onOpen(i)}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('diary.photoOf', {place: i + 1, count: photos.length})}
            testID={`open-photo-${i}`}>
            <Photo photo={photo} style={[styles.photo, {height, width: height * shapeOf(photo)}]} />
          </Pressable>
        </Animated.View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  // To the screen's edges, the first photo on the gutter.
  strip: {flexGrow: 0, marginHorizontal: -SPACE.lg, marginTop: SPACE.sm},
  row: {paddingHorizontal: SPACE.lg, gap: SPACE.sm},
  photo: {borderRadius: RADIUS.card},
});
