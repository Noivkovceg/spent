import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../ui/atoms/IconButton';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {ideaTitle} from '../hooks/useCalendarActions';
import type {PlacedIdea} from '../hooks/useFreeTimeIdea';

interface IdeaCardProps {
  placed: PlacedIdea;
  /** The free stretch has begun: the timer can start at once. */
  begun: boolean;
  onPlan: () => void;
  onStart: () => void;
  onDismiss: () => void;
}

/** A free stretch of the day, and one small thing that would fit it. */
export const IdeaCard: React.FC<IdeaCardProps> = ({placed, begun, onPlan, onStart, onDismiss}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatDuration = useFormatDuration();
  return (
    <View style={[styles.card, {backgroundColor: colors.accentSoft}]} testID="free-time-idea">
      <View style={styles.words}>
        <PrimaryText token="micro" color={colors.onAccentSoft} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {t('schedule.freeFor', {length: formatDuration(placed.until - placed.at)})}
        </PrimaryText>
        <PrimaryText
          token="meta"
          weight="semibold"
          color={colors.onAccentSoft}
          numberOfLines={1}
          maxFontSizeMultiplier={1.6}>
          {t('schedule.idea', {title: ideaTitle(placed.idea), length: formatDuration(placed.idea.ms)})}
        </PrimaryText>
      </View>
      <Pill
        tone="primary"
        icon={begun ? 'play' : undefined}
        label={
          begun ? t('time.startShort') : t('schedule.planAt', {time: formatDisplayDate(new Date(placed.at), 'time')})
        }
        onPress={begun ? onStart : onPlan}
        testID="take-idea"
      />
      <IconButton
        icon="x"
        color={colors.onAccentSoft}
        accessibilityLabel={t('schedule.dismissIdea')}
        onPress={onDismiss}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: RADIUS.md,
    paddingLeft: SPACE.md,
  },
  words: {flex: 1, minWidth: 0},
});
