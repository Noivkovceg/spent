import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {IconButton} from '../../../ui/atoms/IconButton';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {MIN_TOUCH, RADIUS, SPACE} from '../../../ui/globalStyles';
import type {PlacedBlock} from '../../../domain/blocks';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {logRejection} from '../../../platform/errorLog';
import {gettingStartedHiddenPreference} from '../../../platform/gettingStarted';
import {navigate} from '../../../platform/navigationUtils';
import {weekInviteHiddenPreference} from '../../../platform/weekInvite';
import {useBlockNow} from '../hooks/useBlockNow';

const openBlock = (block: PlacedBlock) =>
  navigate('BlockScreen', {
    day: block.day,
    blockId: block.blockId ?? undefined,
    ruleId: block.ruleId ?? undefined,
  });

/** One block in a line: its colour, the words, and the one thing to say about it now. */
const BlockLine: React.FC<{
  block: PlacedBlock;
  words: string;
  action: string;
  onAct: (block: PlacedBlock) => Promise<void>;
  quiet: boolean;
  testID: string;
}> = ({block, words, action, onAct, quiet, testID}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <View style={styles.line}>
      <Pressable
        onPress={() => openBlock(block)}
        accessibilityRole="button"
        accessibilityLabel={words}
        accessibilityHint={t('schedule.correctHint')}
        testID={testID}
        style={({pressed}) => [styles.open, pressed && styles.pressed]}>
        <View style={[styles.mark, {backgroundColor: block.color}, quiet && styles.markQuiet]} />
        <PrimaryText
          token="body"
          weight={quiet ? undefined : 'semibold'}
          color={quiet ? colors.secondaryText : colors.primaryText}
          style={styles.words}>
          {words}
        </PrimaryText>
      </Pressable>
      <Pill tone="quiet" label={action} onPress={() => logRejection(onAct(block))} testID={`${testID}-act`} />
    </View>
  );
};

/** On Today: the time block going on and the one that is about to begin, to end, start or correct. */
export const BlockNow: React.FC<{day: IsoDay}> = ({day}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {now, next, unplanned, endNow, startNow} = useBlockNow(day);
  const inviteHidden = usePreference(weekInviteHiddenPreference);
  // While the first steps are shown, one of them offers the same.
  const stepsHidden = usePreference(gettingStartedHiddenPreference);
  const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');

  if (unplanned && !now) {
    return inviteHidden || !stepsHidden ? null : (
      <View style={styles.invite} testID="week-invite">
        <Pressable
          onPress={() => navigate('WeekPlanScreen')}
          accessibilityRole="button"
          accessibilityLabel={t('schedule.invite')}
          style={({pressed}) => [styles.open, pressed && styles.pressed]}>
          <Icon name="layers" size={18} color={colors.accent} />
          <PrimaryText token="meta" weight="medium" color={colors.accent} style={styles.words}>
            {t('schedule.invite')}
          </PrimaryText>
        </Pressable>
        <IconButton
          icon="x"
          color={colors.secondaryText}
          accessibilityLabel={t('schedule.dismissInvite')}
          onPress={() => weekInviteHiddenPreference.set(true)}
          testID="week-invite-hide"
        />
      </View>
    );
  }
  if (!now && !next) {
    return null;
  }
  return (
    <View style={[styles.card, {backgroundColor: colors.containerColor}]} testID="block-now">
      {now ? (
        <BlockLine
          block={now}
          words={t('schedule.blockUntil', {title: now.title, time: clock(now.wholeEnd)})}
          action={t('schedule.endedNow')}
          onAct={endNow}
          quiet={false}
          testID="block-going"
        />
      ) : null}
      {next ? (
        <BlockLine
          block={next}
          words={t('schedule.blockAt', {title: next.title, time: clock(next.start)})}
          action={t('schedule.startedNow')}
          onAct={startNow}
          quiet={now !== null}
          testID="block-next"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {marginTop: SPACE.md, borderRadius: RADIUS.card, paddingVertical: SPACE.xs, paddingRight: SPACE.md},
  line: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm},
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: MIN_TOUCH,
    paddingLeft: SPACE.lg,
  },
  mark: {width: 4, height: 22, borderRadius: 2},
  markQuiet: {opacity: 0.5},
  words: {flexShrink: 1},
  invite: {flexDirection: 'row', alignItems: 'center', marginTop: SPACE.sm, marginRight: -SPACE.xs},
  pressed: {opacity: 0.6},
});
