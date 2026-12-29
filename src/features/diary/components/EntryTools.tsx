import React, {useState} from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {DiaryColor} from '../../../domain/diary';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {PaperPicker} from './PaperPicker';

interface EntryToolsProps {
  /** Left out where photos cannot be added. */
  onPhotos: (() => void) | undefined;
  /** Photos are on their way in. */
  photosBusy: boolean;
  isList: boolean;
  onToggleList: () => void;
  color: DiaryColor;
  onColor: (color: DiaryColor) => void;
  onLabels: () => void;
  pinned: boolean;
  onPin: () => void;
  /** It is in the database: said, because there is no Save to press. */
  saved: boolean;
}

/** What an entry can have besides words, in a row under it, over the keyboard. */
export const EntryTools: React.FC<EntryToolsProps> = ({
  onPhotos,
  photosBusy,
  isList,
  onToggleList,
  color,
  onColor,
  onLabels,
  pinned,
  onPin,
  saved,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [papers, setPapers] = useState(false);
  return (
    <View>
      {papers ? <PaperPicker value={color} onChange={onColor} /> : null}
      <View style={[gs.rowCenter, styles.row]}>
        {onPhotos ? (
          <IconButton
            icon="image"
            accessibilityLabel={t('diary.addPhotos')}
            onPress={() => {
              Keyboard.dismiss();
              onPhotos();
            }}
            busy={photosBusy}
            testID="entry-photos"
          />
        ) : null}
        <IconButton
          icon={isList ? 'pencil' : 'list-checks'}
          accessibilityLabel={isList ? t('diary.asText') : t('diary.asList')}
          onPress={onToggleList}
          testID="entry-list"
        />
        <IconButton
          icon="palette"
          accessibilityLabel={t('diary.paper')}
          onPress={() => setPapers(shown => !shown)}
          testID="entry-paper"
        />
        <IconButton
          icon="tag"
          accessibilityLabel={t('diary.labels')}
          onPress={() => {
            Keyboard.dismiss();
            onLabels();
          }}
          testID="entry-labels"
        />
        <IconButton
          icon="pin"
          color={pinned ? colors.accent : undefined}
          accessibilityLabel={pinned ? t('diary.unpin') : t('diary.pin')}
          onPress={onPin}
          testID="entry-pin"
        />
        <PrimaryText
          token="meta"
          color={colors.secondaryText}
          numberOfLines={1}
          accessibilityLiveRegion="polite"
          style={styles.saved}>
          {saved ? t('diary.saved') : t('diary.savesItself')}
        </PrimaryText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // The first glyph sits on the page's edge, as the back arrow does.
  row: {marginLeft: -SPACE.md},
  saved: {flex: 1, textAlign: 'right'},
});
