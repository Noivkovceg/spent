import React, {useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {DiaryPhoto} from '../../../domain/diary';
import {EntryLine} from '../../../ui/molecules/EntryLine';
import {PhotoStrip} from '../../../ui/molecules/PhotoStrip';
import {PhotoViewer} from '../../../ui/molecules/PhotoViewer';
import {useEntryPhotos} from '../../../ui/hooks/useEntryPhotos';

interface ReceiptPhotosProps {
  photos: readonly DiaryPhoto[];
  /** The photos as they are at that moment: the camera can be open for a while. */
  now: () => readonly DiaryPhoto[];
  onChange: (photos: readonly DiaryPhoto[]) => void;
}

/** The receipt of a payment, photographed: a line that adds one, and those there are. Saved with the payment. */
export const ReceiptPhotos: React.FC<ReceiptPhotosProps> = ({photos, now, onChange}) => {
  const {t} = useTranslation();
  const {canAdd, busy, add, remove, share} = useEntryPhotos(now, onChange);
  const [looking, setLooking] = useState<number | null>(null);
  if (!canAdd && photos.length === 0) {
    return null;
  }
  return (
    <View>
      {canAdd ? (
        <EntryLine
          label={t('transaction.receipt')}
          value={busy ? t('transaction.receiptComing') : t('transaction.receiptAdd')}
          onPress={() => {
            if (!busy) {
              add();
            }
          }}
          testID="receipt-row"
        />
      ) : null}
      <PhotoStrip photos={photos} small={false} onOpen={setLooking} />
      {looking !== null && photos.length > 0 ? (
        <PhotoViewer
          photos={photos}
          start={looking}
          onClose={() => setLooking(null)}
          onRemove={remove}
          onShare={share}
        />
      ) : null}
    </View>
  );
};
