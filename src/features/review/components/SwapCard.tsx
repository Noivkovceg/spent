import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {GoalNow} from '../../../domain/goalProgress';
import type {SwapRows} from '../../../domain/swap';
import {expenseDescriptionSchema} from '../../../i18n/validationSchema';
import {AmountInput} from '../../../ui/atoms/AmountInput';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {Icon} from '../../../ui/atoms/Icons';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {Stepper} from '../../../ui/atoms/Stepper';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {RowTile} from '../../../ui/molecules/Row';
import {useMonthPeriod} from '../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {goalWords} from '../goalText';
import {useSay} from '../hooks/useSay';
import {useSwap} from '../hooks/useSwap';
import {useSwapGoals} from '../hooks/useSwapGoals';
import {swapWords} from '../swapText';

/** The key of "Something else": a space, which no name offered can be. */
const OTHER = ' ';

interface SideProps {
  label: string;
  /** What is chosen now. */
  value: string;
  choices: ReadonlyArray<{key: string; label: string}>;
  chosen: string;
  onChoose: (key: string) => void;
  testID: string;
}

/** One side of the swap: what it is, and on a tap the others it could be. */
const Side: React.FC<SideProps> = ({label, value, choices, chosen, onChoose, testID}) => {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{expanded: open}}
        accessibilityLabel={[label, value].join(', ')}
        testID={testID}
        style={styles.line}>
        <PrimaryText token="body" color={colors.secondaryText}>
          {label}
        </PrimaryText>
        <View style={styles.value}>
          <PrimaryText token="body" weight="semibold" style={styles.name}>
            {value}
          </PrimaryText>
          <Icon name="chevron-down" size={16} color={colors.secondaryText} />
        </View>
      </Pressable>
      {open ? (
        <ChoiceChips
          choices={choices}
          value={chosen}
          onChange={key => {
            onChoose(key);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
};

interface SwapCardProps {
  rows: SwapRows;
  /** The month a goal would be for, and the goals it has. */
  month: string;
  goals: readonly GoalNow[];
  /** The thing to begin with; the one that weighs most when left out. */
  startWith?: string;
}

/**
 * "Instead of the taxi, the bus, 6 of 12 times": what that would keep and how long it would take, from the
 * user's own payments, and a tap to make it a goal. Not drawn when nothing was paid for often.
 */
export const SwapCard: React.FC<SwapCardProps> = ({rows, month, goals, startWith}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const monthName = monthTitleOf(useMonthPeriod(month)).shown;
  const swap = useSwap(rows, startWith);
  const asGoals = useSwapGoals(month, goals);
  if (!swap) {
    return null;
  }
  const {from, to, times, outcome} = swap;
  const words = to && outcome ? swapWords(from, to, times, outcome, say) : null;

  const goalLines =
    to && words
      ? [
          {testID: 'swap-less', ...asGoals.less(from, times)},
          ...[asGoals.more(to, times)].flatMap(more => (more ? [{testID: 'swap-more', ...more}] : [])),
        ]
      : [];

  return (
    <View testID="swap" style={[styles.card, {backgroundColor: colors.containerColor}]}>
      <View style={styles.head}>
        <RowTile icon="arrow-left-right" tint={colors.accent} />
        <View style={gs.flex1}>
          <PrimaryText token="body" weight="semibold" accessibilityRole="header">
            {t('review.swap')}
          </PrimaryText>
          <PrimaryText token="body" color={colors.secondaryText} style={styles.hint}>
            {t('review.swapHint')}
          </PrimaryText>
        </View>
      </View>

      <Side
        label={t('review.swapFrom')}
        value={from.name}
        choices={swap.froms.map(({name}) => ({key: name, label: name}))}
        chosen={from.name}
        onChoose={swap.chooseFrom}
        testID="swap-from"
      />
      <Side
        label={t('review.swapTo')}
        value={swap.isOwn ? t('review.swapOther') : (to?.name ?? '')}
        choices={[...swap.tos.map(({name}) => ({key: name, label: name})), {key: OTHER, label: t('review.swapOther')}]}
        chosen={swap.isOwn ? OTHER : (to?.name ?? '')}
        onChoose={key => (key === OTHER ? swap.nameOwn('') : swap.chooseTo(key))}
        testID="swap-to"
      />
      {swap.isOwn ? (
        <View style={styles.own}>
          <CustomInput
            colors={colors}
            input={swap.typed}
            setInput={swap.nameOwn}
            label={t('review.swapName')}
            placeholder={t('review.swapNameHint')}
            autoCapitalize="sentences"
            schema={expenseDescriptionSchema}
            testID="swap-name"
          />
          {swap.isCostAsked ? (
            <AmountInput
              value={swap.cost}
              onChangeText={swap.setCost}
              label={t('review.swapCost')}
              returnKeyType="done"
              testID="swap-cost"
            />
          ) : null}
        </View>
      ) : null}
      <View style={styles.line}>
        <PrimaryText token="body" color={colors.secondaryText} style={gs.flexShrink}>
          {t('review.swapOutOf', {total: from.times})}
        </PrimaryText>
        <Stepper
          value={times}
          min={1}
          max={from.times}
          onChange={swap.setTimes}
          label={t('review.swapTimes', {part: times, total: from.times})}
          fewerLabel={t('review.fewerTimes')}
          moreLabel={t('review.moreTimes')}
        />
      </View>

      {swap.isSame && to ? (
        <PrimaryText token="body" color={colors.secondaryText} style={styles.outcome}>
          {t('review.swapSameThing', {from: from.name, to: to.name})}
        </PrimaryText>
      ) : null}
      {words ? (
        <>
          <View
            accessible
            accessibilityLiveRegion="polite"
            testID="swap-outcome"
            style={[styles.outcome, styles.result, {backgroundColor: colors.accentSoft}]}>
            <PrimaryText token="body" weight="semibold" color={colors.onAccentSoft}>
              {words.money}
            </PrimaryText>
            <PrimaryText token="body" color={colors.onAccentSoft}>
              {words.each}
            </PrimaryText>
            {words.time === null ? null : (
              <PrimaryText token="body" color={colors.onAccentSoft}>
                {words.time}
              </PrimaryText>
            )}
          </View>
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.asGoal}>
            {t('review.swapGoal', {month: monthName})}
          </PrimaryText>
          <View style={styles.goals}>
            {goalLines.map(({testID, goal, isSet, set}) =>
              isSet ? (
                <View key={testID} style={styles.set} accessible testID={testID}>
                  <Icon name="check" size={16} color={colors.accent} strokeWidth={3} />
                  <PrimaryText token="meta" weight="medium" color={colors.accent} style={gs.flexShrink}>
                    {goalWords(goal, '', say)}
                  </PrimaryText>
                </View>
              ) : (
                <Pill
                  key={testID}
                  tone="quiet"
                  icon="target"
                  label={goalWords(goal, '', say)}
                  onPress={set}
                  testID={testID}
                />
              ),
            )}
          </View>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.card, padding: SPACE.lg, marginTop: SPACE.xs},
  head: {flexDirection: 'row', gap: SPACE.md, marginBottom: SPACE.sm},
  hint: {marginTop: 2},
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 48,
  },
  value: {flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1},
  name: {flexShrink: 1, textAlign: 'right'},
  own: {gap: SPACE.md, paddingBottom: SPACE.sm},
  outcome: {marginTop: SPACE.sm},
  result: {borderRadius: RADIUS.card, padding: SPACE.lg, gap: SPACE.xs},
  asGoal: {marginTop: SPACE.lg, marginBottom: SPACE.sm},
  // 12 between two lines of pills keeps their 48 targets apart.
  goals: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SPACE.sm, rowGap: SPACE.md},
  set: {flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, flexShrink: 1},
});
