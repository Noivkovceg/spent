import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {IsoDay} from '../../../domain/types';
import {logRejection} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row, RowTile} from '../../../ui/molecules/Row';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {monthTitleOf} from '../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {useReviewCard} from '../hooks/useReviewCard';
import {useSay} from '../hooks/useSay';
import {GoalLine} from './GoalLine';
import {WeekCard} from './WeekCard';

/** The rest is one tap away: Today is about the day. */
const GOALS_SHOWN = 4;

/** Drawn only on today's page: a goal's figures are of now, whichever day one looks at. */
const TodayCard: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const {invitation, uninvited, goals, period, daysLeft, previous, tick} = useReviewCard();
  const openGoals = () => navigate('MonthReviewScreen', {month: previous});
  const more = goals.length - GOALS_SHOWN;
  return (
    <>
      {invitation ? (
        <View testID="review-invitation" style={[styles.invite, {backgroundColor: colors.containerColor}]}>
          <View style={styles.words}>
            <RowTile icon="notebook-pen" tint={colors.accent} />
            <View style={gs.flex1}>
              <PrimaryText token="body" weight="semibold" accessibilityRole="header">
                {t('review.invite', {month: monthTitleOf(invitation.period).shown})}
              </PrimaryText>
              <PrimaryText token="meta" color={colors.secondaryText} style={styles.body}>
                {t('review.inviteBody', {next: monthTitleOf(invitation.next).shown})}
              </PrimaryText>
            </View>
          </View>
          <View style={styles.action}>
            <Pill
              tone="primary"
              label={invitation.started ? t('review.goOn') : t('review.start')}
              onPress={() => navigate('MonthReviewScreen', {month: invitation.month})}
              testID="start-review"
            />
          </View>
        </View>
      ) : null}
      {uninvited ? <WeekCard /> : null}
      {goals.length > 0 ? (
        <ListSection
          title={t('review.goalsFor', {month: monthTitleOf(period).shown})}
          trailing={t('review.daysLeft', {count: daysLeft})}>
          {goals.slice(0, GOALS_SHOWN).map((now, index) => (
            <GoalLine
              key={now.goal.id}
              now={now}
              say={say}
              index={index}
              onPress={openGoals}
              onTick={() => logRejection(tick(now))}
            />
          ))}
          {more > 0 ? <Row title={t('review.moreGoals', {count: more})} onPress={openGoals} /> : null}
        </ListSection>
      ) : null}
    </>
  );
};

/** On Today: the month's goals so far, and one look back: the monthly review that is due, or else the last week. */
export const ReviewCard: React.FC<{day: IsoDay}> = ({day}) => {
  const today = useToday();
  return day === today ? <TodayCard /> : null;
};

const styles = StyleSheet.create({
  invite: {borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.lg},
  words: {flexDirection: 'row', gap: SPACE.md},
  body: {marginTop: 2},
  action: {flexDirection: 'row', marginTop: SPACE.md, marginStart: 36 + SPACE.md},
});
