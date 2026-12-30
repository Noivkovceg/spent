import React, {useCallback} from 'react';
import {StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../ui/atoms/IconButton';
import {Row} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {canGoOn, durationOf, type TimeEntryData} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {CategoryRef} from '../../../domain/types';

interface EntryRowProps {
  entry: TimeEntryData;
  category: CategoryRef | undefined;
  /** What was spent during it; 0 for nothing. */
  spent: number;
  now: number;
  onPress: (entry: TimeEntryData) => void;
  /** Held down: all that can be done with it. */
  onMenu: (entry: TimeEntryData) => void;
  /** Given on today's page: the running one can be stopped here, and a finished one gone on with. */
  onStop?: (entry: TimeEntryData) => void;
  onGoOn?: (entry: TimeEntryData) => void;
}

/** One stretch of time in a day's list: what it was, from when to when, how long, and what it cost. */
export const EntryRow: React.FC<EntryRowProps> = React.memo(
  ({entry, category, spent, now, onPress, onMenu, onStop, onGoOn}) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const formatAmount = useFormatAmount();
    const formatDuration = useFormatDuration();
    const clock = (ms: number): string => formatDisplayDate(new Date(ms), 'time');
    const times = t('time.fromTo', {
      from: clock(entry.startAt),
      to: entry.endAt === null ? t('time.now') : clock(entry.endAt),
    });
    const title = entry.title || t('time.noName');
    const runs = entry.endAt === null;
    const act = runs ? onStop : canGoOn(entry, now) ? onGoOn : undefined;
    const actLabel = runs ? t('time.stopOf', {title}) : t('time.goOnOf', {title});
    const doIt = useCallback(() => act?.(entry), [act, entry]);
    const openMenu = useCallback(() => onMenu(entry), [onMenu, entry]);
    const onAction = useCallback(
      (event: AccessibilityActionEvent) => (event.nativeEvent.actionName === 'timer' ? doIt() : openMenu()),
      [doIt, openMenu],
    );
    return (
      <Row
        icon={category ? undefined : 'timer'}
        dynamicIcon={category?.icon || undefined}
        tint={category?.color}
        title={title}
        titleColor={entry.title ? undefined : colors.attention}
        subtitle={category ? `${times} · ${category.name}` : times}
        amount={formatDuration(durationOf(entry, now))}
        amountNote={spent > 0 ? t('time.spentDuring', {amount: formatAmount(spent)}) : undefined}
        onPress={() => onPress(entry)}
        onLongPress={openMenu}
        chevron={false}
        trailing={
          act ? (
            <View style={styles.act}>
              <IconButton
                icon={runs ? 'square' : 'play'}
                color={colors.accent}
                accessibilityLabel={actLabel}
                onPress={doIt}
              />
            </View>
          ) : undefined
        }
        // The row is one thing to a screen reader, its button an action of it.
        accessibilityActions={[
          ...(act ? [{name: 'timer', label: actLabel}] : []),
          {name: 'menu', label: t('common.moreActions')},
        ]}
        onAccessibilityAction={onAction}
        testID={`entry-${entry.id}`}
      />
    );
  },
);

const styles = StyleSheet.create({
  // The button's box is its touch; its glyph stands where the other rows end.
  act: {marginEnd: -12, marginStart: -8, marginVertical: -6},
});
