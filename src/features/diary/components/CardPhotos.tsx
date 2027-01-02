import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {DiaryPhoto} from '../../../domain/diary';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SHOWN_ON_CARD, shapeOnCard, shapeOf} from '../../../ui/photoShapes';
import {Photo} from '../../../ui/atoms/Photo';

/** An entry's first photos at the head of its card, side by side and as tall as one another. */
export const CardPhotos: React.FC<{photos: readonly DiaryPhoto[]}> = ({photos}) => {
  const shown = photos.slice(0, SHOWN_ON_CARD);
  const more = photos.length - shown.length;
  if (shown.length === 0) {
    return null;
  }
  return (
    <View style={[styles.row, {aspectRatio: shapeOnCard(photos)}]}>
      {shown.map((photo, i) => (
        <View key={photo.name} style={{flex: shapeOf(photo)}}>
          <Photo photo={photo} style={styles.photo} />
          {more > 0 && i === shown.length - 1 ? (
            <View style={styles.more}>
              <PrimaryText token="body" weight="semibold" variant="number" color="#FFFFFF">
                {`+${more}`}
              </PrimaryText>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 2, width: '100%'},
  photo: {flex: 1},
  // Dark enough for white figures over any photo.
  more: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
});
