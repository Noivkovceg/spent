import React, {useCallback, useState} from 'react';
import {Pressable, StyleSheet, TextInput, View, useWindowDimensions} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {hasPhotos} from '../../../../data/photos';
import {getDiaryEntry} from '../../../../data/services/diaryService';
import {isBlank, labelsOf, type DiaryEntry, type DiaryPhoto} from '../../../../domain/diary';
import {MAX_DIARY, MAX_TEXT} from '../../../../domain/limits';
import type {HomeStackParamList} from '../../../../navigation/types';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import {selectUserId} from '../../../../store/slices/userIdSlice';
import {useAppSelector} from '../../../../store/hooks';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {IconButton} from '../../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {useTheme} from '../../../../ui/context/ThemeContext';
import {paperOf} from '../../../../ui/diaryPapers';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useEntryName} from '../../../../ui/hooks/useEntryName';
import {useKeyboardHeight} from '../../../../ui/hooks/useKeyboardHeight';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {typeStyle} from '../../../../ui/typeScale';
import {EntryMoment} from '../../components/EntryMoment';
import {EntryTools} from '../../components/EntryTools';
import {ItemsField} from '../../components/ItemsField';
import {PhotoStrip} from '../../../../ui/molecules/PhotoStrip';
import {PhotoViewer} from '../../../../ui/molecules/PhotoViewer';
import {useDiary} from '../../hooks/useDiary';
import {useDiaryEditor} from '../../hooks/useDiaryEditor';
import {useEntryActions} from '../../hooks/useEntryActions';
import {useEntryPhotos} from '../../../../ui/hooks/useEntryPhotos';

type Opening = Parameters<typeof useDiaryEditor>[1];

/** With less height than this over the keyboard, only the words being written stay: a phone held sideways. */
const ROOM_FOR_ALL = 320;

const Entry: React.FC<{entry: DiaryEntry | null; opening: Opening}> = ({entry, opening}) => {
  const {t} = useTranslation();
  const {colors, isDark} = useTheme();
  const {height} = useWindowDimensions();
  const keyboard = useKeyboardHeight();
  const [writing, setWriting] = useState(false);
  const {draft, change, toggleList, saved, withEntry, photosNow, close} = useDiaryEditor(entry, opening);
  const {remove, actionsFor, archive} = useEntryActions(true);
  const nameOf = useEntryName();
  const [looking, setLooking] = useState<number | null>(null);
  const setPhotos = useCallback((photos: readonly DiaryPhoto[]) => change({photos}), [change]);
  const pictures = useEntryPhotos(photosNow, setPhotos);
  const known = labelsOf(useDiary() ?? []);
  const paper = paperOf(draft.color, isDark);

  const openLabels = () => {
    void SheetManager.show('diary-labels-sheet', {
      payload: {chosen: draft.labels, known, onChange: labels => change({labels: [...labels]})},
    });
  };
  const openMenu = () =>
    logRejection(
      withEntry(now => {
        /** What takes the entry away also closes its page, and nothing more is written to it. */
        const away = (act: () => void) => () => {
          close();
          act();
          goBack();
        };
        void SheetManager.show('row-actions-sheet', {
          payload: {
            title: nameOf(now),
            onDelete: away(() => remove(now)),
            extraActions: actionsFor(now)
              // The pin has its own button here.
              .filter(({name}) => name !== 'pin')
              .map(action =>
                action.name === 'archive' ? {...action, onPress: away(() => logRejection(archive(now)))} : action,
              ),
          },
        });
      }),
    );

  const head = (
    <>
      <PhotoStrip photos={draft.photos} small={keyboard > 0} onOpen={setLooking} />
      <EntryMoment day={draft.day} minute={draft.minute} onChange={change} />
      <TextInput
        value={draft.title}
        onChangeText={title => change({title})}
        placeholder={t('diary.titlePlaceholder')}
        placeholderTextColor={colors.secondaryText}
        accessibilityLabel={t('diary.titlePlaceholder')}
        autoCapitalize="sentences"
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        maxLength={MAX_TEXT}
        testID="entry-title"
        style={[gs.noFontPadding, styles.title, {color: colors.primaryText}]}
      />
    </>
  );
  const labels =
    draft.labels.length > 0 ? (
      <Pressable
        onPress={openLabels}
        accessibilityRole="button"
        accessibilityLabel={t('common.fieldValue', {field: t('diary.labels'), value: draft.labels.join(', ')})}
        style={styles.labels}>
        {draft.labels.map(label => (
          <View key={label} style={[styles.label, {borderColor: colors.inputBorder}]}>
            <PrimaryText token="meta" numberOfLines={1} color={colors.secondaryText}>
              {label}
            </PrimaryText>
          </View>
        ))}
      </Pressable>
    ) : null;
  const tools = (
    <EntryTools
      onPhotos={hasPhotos() ? pictures.add : undefined}
      photosBusy={pictures.busy}
      isList={draft.isList}
      onToggleList={toggleList}
      color={draft.color}
      onColor={color => change({color})}
      onLabels={openLabels}
      pinned={draft.pinned}
      onPin={() => change({pinned: !draft.pinned})}
      saved={saved || entry !== null}
    />
  );
  const tight = writing && keyboard > 0 && height - keyboard < ROOM_FOR_ALL;

  return (
    <PrimaryView colors={paper ? {...colors, primaryBackground: paper} : colors}>
      {tight ? null : (
        <AppBar
          variant="pushed"
          title={entry !== null && entry.archivedAt !== null ? t('diary.archiveTitle') : ''}
          onBack={goBack}
          trailing={
            <IconButton
              icon="more-vertical"
              accessibilityLabel={t('common.moreActions')}
              onPress={openMenu}
              disabled={isBlank(draft)}
              testID="entry-menu"
            />
          }
        />
      )}
      {draft.isList ? (
        <FormScroll footer={tools}>
          {head}
          <ItemsField body={draft.body} onBody={body => change({body})} />
          {labels}
        </FormScroll>
      ) : (
        <View style={[gs.flex1, {paddingBottom: keyboard}]}>
          {tight ? null : head}
          <TextInput
            value={draft.body}
            onChangeText={body => change({body})}
            onFocus={() => setWriting(true)}
            onBlur={() => setWriting(false)}
            placeholder={t('diary.bodyPlaceholder')}
            placeholderTextColor={colors.secondaryText}
            accessibilityLabel={t('diary.bodyPlaceholder')}
            autoCapitalize="sentences"
            autoFocus={entry === null}
            multiline
            maxLength={MAX_DIARY}
            testID="entry-body"
            style={[gs.flex1, gs.noFontPadding, styles.body, {color: colors.primaryText}]}
          />
          {tight ? null : labels}
          {tight ? null : tools}
        </View>
      )}
      {looking !== null && draft.photos.length > 0 ? (
        <PhotoViewer
          photos={draft.photos}
          start={looking}
          onClose={() => setLooking(null)}
          onRemove={pictures.remove}
          onShare={pictures.share}
        />
      ) : null}
    </PrimaryView>
  );
};

const SavedEntry: React.FC<{entryId: string; opening: Opening}> = ({entryId, opening}) => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback((id: string) => getDiaryEntry(userId, id), [userId]);
  const state = useRecord(entryId, load);
  return <RecordGate state={state}>{entry => <Entry entry={entry} opening={opening} />}</RecordGate>;
};

/** One entry of the diary, to read and to write in: there is nothing to press to keep it. */
export const DiaryEntryScreen = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'DiaryEntryScreen'>>().params;
  const today = useToday();
  const [opening] = useState((): Opening => {
    const day = params?.day ?? today;
    const now = new Date();
    // Something written about today is written now; about another day, at no time in particular.
    const minute = params?.minute ?? (day === today ? now.getHours() * 60 + now.getMinutes() : null);
    return {day, minute, isList: false};
  });
  return params?.entryId ? (
    <SavedEntry entryId={params.entryId} opening={opening} />
  ) : (
    <Entry entry={null} opening={opening} />
  );
};

const styles = StyleSheet.create({
  title: {...typeStyle('barTitle'), paddingTop: SPACE.md, paddingBottom: SPACE.sm},
  // The words are inset by the page alone, and begin at the top however tall the field is.
  body: {...typeStyle('body'), textAlignVertical: 'top', paddingBottom: SPACE.sm},
  labels: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.xs, paddingVertical: SPACE.md},
  label: {borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACE.md, paddingVertical: 2, maxWidth: '100%'},
});
