import React, {memo} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {itemsOf, type DiaryEntry} from '../../../domain/diary';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useTheme} from '../../../ui/context/ThemeContext';
import {paperOf} from '../../../ui/diaryPapers';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {useEntryName} from '../../../ui/hooks/useEntryName';
import {useRowActions, type RowExtraAction} from '../../../ui/hooks/useRowActions';
import {CARD_LINES} from '../diaryColumns';
import {clockOf} from '../diaryText';
import {CardPhotos} from './CardPhotos';

/** More than a card can show; a long entry is not laid out whole to show its first lines. */
const LETTERS_SHOWN = 500;

interface EntryCardProps {
  entry: DiaryEntry;
  onOpen: (entry: DiaryEntry) => void;
  onDelete: (entry: DiaryEntry) => void;
  /** Pin, put away, make a task, share. */
  actionsFor: (entry: DiaryEntry) => RowExtraAction[];
}

/** An entry as it lies on the diary's page: its first lines on its own paper. A long press lists what can be done to it. */
export const EntryCard: React.FC<EntryCardProps> = memo(({entry, onOpen, onDelete, actionsFor}) => {
  const {t} = useTranslation();
  const {colors, isDark} = useTheme();
  const name = useEntryName()(entry);
  const {day, minute, title, body, isList, labels, photos, pinned} = entry;
  const actions = useRowActions({
    onDelete: () => onDelete(entry),
    menuTitle: name,
    extraActions: actionsFor(entry),
  });
  // What is still to do comes first, as on its page.
  const items = isList ? itemsOf(body) : [];
  const ordered = [...items.filter(({done}) => !done), ...items.filter(({done}) => done)];
  const more = ordered.length - CARD_LINES;
  const date = formatDisplayDate(day, 'weekdayDayMonth');
  const when = minute === null ? date : t('diary.dayAndTime', {day: date, time: clockOf(day, minute)});
  return (
    <Pressable
      onPress={() => onOpen(entry)}
      onLongPress={actions.openMenu}
      accessibilityRole="button"
      accessibilityLabel={t('diary.cardSpoken', {name, when})}
      accessibilityActions={actions.accessibilityActions}
      onAccessibilityAction={actions.onAccessibilityAction}
      android_ripple={{color: colors.controlFill}}
      testID={`entry-${entry.id}`}
      style={[styles.card, {backgroundColor: paperOf(entry.color, isDark) ?? colors.containerColor}]}>
      {photos.length > 0 ? (
        <View style={styles.photos}>
          <CardPhotos photos={photos} />
        </View>
      ) : null}
      {title === '' ? null : (
        <PrimaryText token="body" weight="semibold" numberOfLines={3}>
          {title}
        </PrimaryText>
      )}
      {isList ? (
        <View style={styles.items}>
          {ordered.slice(0, CARD_LINES).map((item, i) => (
            <View key={i} style={[gs.row, gs.gap8]}>
              <View style={styles.box}>
                <Icon name={item.done ? 'square-check' : 'square'} size={16} color={colors.secondaryText} />
              </View>
              <PrimaryText
                token="meta"
                numberOfLines={2}
                color={item.done ? colors.secondaryText : colors.primaryText}
                style={[gs.flex1, item.done ? styles.done : undefined]}>
                {item.text}
              </PrimaryText>
            </View>
          ))}
          {more > 0 ? (
            <PrimaryText token="meta" color={colors.secondaryText}>
              {t('diary.moreItems', {count: more})}
            </PrimaryText>
          ) : null}
        </View>
      ) : body === '' ? null : (
        <PrimaryText token="meta" numberOfLines={CARD_LINES}>
          {body.slice(0, LETTERS_SHOWN)}
        </PrimaryText>
      )}
      <View style={styles.foot}>
        {pinned ? <Icon name="pin" size={14} color={colors.secondaryText} /> : null}
        <PrimaryText token="meta" variant="number" color={colors.secondaryText} style={gs.flexShrink}>
          {when}
        </PrimaryText>
        {labels.map(label => (
          <View key={label} style={[styles.label, {borderColor: colors.inputBorder}]}>
            <PrimaryText token="meta" numberOfLines={1} color={colors.secondaryText}>
              {label}
            </PrimaryText>
          </View>
        ))}
      </View>
    </Pressable>
  );
});
EntryCard.displayName = 'EntryCard';

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.card, overflow: 'hidden', padding: SPACE.lg, gap: SPACE.sm},
  // To the card's own edges.
  photos: {marginTop: -SPACE.lg, marginHorizontal: -SPACE.lg, marginBottom: SPACE.xs},
  items: {gap: SPACE.xs},
  // The box sits on the first line's middle.
  box: {paddingTop: 2},
  done: {textDecorationLine: 'line-through'},
  foot: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACE.xs},
  label: {borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACE.sm, maxWidth: '100%'},
});
