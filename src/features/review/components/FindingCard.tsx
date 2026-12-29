import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {GrowBar} from '../../../ui/atoms/GrowBar';
import {Icon} from '../../../ui/atoms/Icons';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {Pill} from '../../../ui/atoms/Pill';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {RowTile} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';

interface Compared {
  here: number;
  before: number;
  /** What a full bar stands for; the longer of the two when left out. */
  whole?: number;
  /** The two months' short names, under which the bars stand. */
  hereLabel: string;
  beforeLabel: string;
}

interface FindingCardProps {
  title: string;
  body: readonly string[];
  /** The category's own icon and colour, when it is about one. */
  category?: {icon: string; color: string};
  /** Drawn when there is no category. */
  icon: IconName;
  /** The month beside the one before, as two bars. The sentences say the same in figures. */
  compared?: Compared | null;
  /** Left out where no goal can come of it. */
  onGoal?: () => void;
  /** There is one already. */
  goalSet: boolean;
  /** Opens the records behind it. */
  onOpen?: () => void;
  testID?: string;
}

/** One thing that stood out: a sentence, its figures, and the step to a goal. */
export const FindingCard: React.FC<FindingCardProps> = ({
  title,
  body,
  category,
  icon,
  compared,
  onGoal,
  goalSet,
  onOpen,
  testID,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const tint = category?.color ?? colors.accent;
  const longest = compared ? (compared.whole ?? Math.max(compared.here, compared.before)) : 0;
  const bar = (label: string, value: number, color: string, index: number) => (
    <View style={styles.line}>
      <PrimaryText token="meta" color={colors.secondaryText} style={styles.month} numberOfLines={1}>
        {label}
      </PrimaryText>
      <View style={styles.track}>
        <GrowBar direction="along" share={longest > 0 ? value / longest : 0} color={color} index={index} />
      </View>
    </View>
  );
  return (
    <View testID={testID} style={[styles.card, {backgroundColor: colors.containerColor}]}>
      <View accessible accessibilityLabel={[title, ...body].join('. ').replaceAll('.. ', '. ')} style={styles.words}>
        <RowTile icon={category ? undefined : icon} dynamicIcon={category?.icon} tint={tint} />
        <View style={gs.flex1}>
          <PrimaryText token="body" weight="semibold">
            {title}
          </PrimaryText>
          {body.map(sentence => (
            <PrimaryText key={sentence} token="body" color={colors.secondaryText} style={styles.sentence}>
              {sentence}
            </PrimaryText>
          ))}
        </View>
      </View>
      {compared ? (
        <View style={styles.bars} importantForAccessibility="no-hide-descendants">
          {bar(compared.hereLabel, compared.here, tint, 0)}
          {bar(compared.beforeLabel, compared.before, colors.inputBorder, 1)}
        </View>
      ) : null}
      {goalSet || onGoal || onOpen ? (
        <View style={styles.actions}>
          {goalSet ? (
            <View style={styles.set}>
              <Icon name="check" size={16} color={colors.accent} strokeWidth={3} />
              <PrimaryText token="meta" weight="medium" color={colors.accent} style={gs.flexShrink}>
                {t('review.goalIsSet')}
              </PrimaryText>
            </View>
          ) : onGoal ? (
            <Pill tone="quiet" icon="target" label={t('review.makeGoal')} onPress={onGoal} />
          ) : null}
          {onOpen ? <Pill tone="quiet" label={t('review.lookCloser')} onPress={onOpen} /> : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.card, padding: SPACE.lg, marginBottom: SPACE.sm},
  words: {flexDirection: 'row', gap: SPACE.md},
  sentence: {marginTop: 2},
  bars: {marginTop: SPACE.md, marginStart: 36 + SPACE.md, gap: 6},
  line: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm},
  month: {minWidth: 36},
  track: {flex: 1, height: 8},
  // From the card's own edge, where both fit beside each other. 12 between two lines of pills keeps their 48 targets apart.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACE.sm,
    rowGap: SPACE.md,
    marginTop: SPACE.md,
  },
  set: {flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, flexShrink: 1},
});
