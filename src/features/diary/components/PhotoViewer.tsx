import React, {useState} from 'react';
import {FlatList, Modal, StyleSheet, View, useWindowDimensions} from 'react-native';
import {useTranslation} from 'react-i18next';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {DiaryPhoto} from '../../../domain/diary';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE} from '../../../ui/globalStyles';
import {ZoomablePhoto} from './ZoomablePhoto';

interface PhotoViewerProps {
  photos: readonly DiaryPhoto[];
  /** The photo it opens on. */
  start: number;
  onClose: () => void;
  onRemove: (photo: DiaryPhoto) => void;
  onShare: (photo: DiaryPhoto) => void;
}

const INK = '#FFFFFF';

/** The photos of an entry, one to a page, over everything. A tap hides what is written over them. */
export const PhotoViewer: React.FC<PhotoViewerProps> = ({photos, start, onClose, onRemove, onShare}) => {
  const {t} = useTranslation();
  const {width, height} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(start);
  const [bare, setBare] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const photo = photos[at];
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.page}>
        <FlatList
          // A turned phone lays the pages out anew, from the one that is open.
          key={width}
          data={photos}
          keyExtractor={({name}) => name}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          initialScrollIndex={at}
          getItemLayout={(_, index) => ({length: width, offset: width * index, index})}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={event => setAt(Math.round(event.nativeEvent.contentOffset.x / width))}
          renderItem={({item}) => (
            <ZoomablePhoto
              photo={item}
              width={width}
              height={height}
              zoomed={zoomed}
              onZoomed={setZoomed}
              onTap={() => setBare(hidden => !hidden)}
            />
          )}
        />
        {bare || !photo ? null : (
          <View style={[styles.bar, {paddingTop: insets.top + SPACE.xs}]}>
            <IconButton icon="arrow-left" color={INK} accessibilityLabel={t('common.goBack')} onPress={onClose} />
            <PrimaryText token="meta" variant="number" color={INK} style={styles.place}>
              {photos.length > 1 ? t('diary.placeOf', {place: at + 1, total: photos.length}) : ''}
            </PrimaryText>
            <IconButton
              icon="share-2"
              color={INK}
              accessibilityLabel={t('common.share')}
              onPress={() => onShare(photo)}
              testID="share-photo"
            />
            <IconButton
              icon="trash-2"
              color={INK}
              accessibilityLabel={t('diary.removePhoto')}
              onPress={() => {
                onClose();
                onRemove(photo);
              }}
              testID="remove-photo"
            />
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: '#000000'},
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.xs,
    paddingBottom: SPACE.xs,
    // White is read over a white photo too.
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  place: {flex: 1},
});
