import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {Row} from '../../../../ui/molecules/Row';
import {ToggleRow} from '../../../../ui/molecules/ToggleRow';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../../ui/hooks/useTimeCategories';
import {SPACE} from '../../../../ui/globalStyles';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {WeekPicture} from '../../components/WeekPicture';
import {useBlockTimes} from '../../hooks/useBlockTimes';
import {useDaysText} from '../../hooks/useDaysText';
import {useWeekPlan, type ExampleKey, type WeekExample} from '../../hooks/useWeekPlan';

/** What a week without a plan offers: the blocks most weeks have, to pick from and adjust after. */
const FirstWeek: React.FC<{
  examples: readonly WeekExample[];
  onAdd: (picked: readonly WeekExample[]) => Promise<void>;
}> = ({examples, onAdd}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const daysText = useDaysText();
  const {timesOf} = useBlockTimes();
  const [left, setLeft] = useState<readonly ExampleKey[]>([]);
  const picked = examples.filter(example => !left.includes(example.key));
  return (
    <>
      <PrimaryText token="body" color={colors.secondaryText} style={styles.words}>
        {t('schedule.weekEmpty')}
      </PrimaryText>
      <ListSection>
        {examples.map(({key, label, fields}) => (
          <ToggleRow
            key={key}
            icon="layers"
            tint={fields.color}
            title={label}
            subtitle={[daysText(fields.days), timesOf(fields)].join(' · ')}
            value={!left.includes(key)}
            onValueChange={on => setLeft(current => (on ? current.filter(one => one !== key) : [...current, key]))}
            testID={`example-${key}`}
          />
        ))}
      </ListSection>
      <View style={styles.buttons}>
        <PrimaryButton
          onPress={() => logRejection(onAdd(picked))}
          colors={colors}
          buttonTitle={t('schedule.addExamples', {count: picked.length})}
          disabled={picked.length === 0}
        />
        <PrimaryButton
          onPress={() => navigate('BlockRuleScreen', {})}
          colors={colors}
          buttonTitle={t('schedule.addOwn')}
          variant="secondary"
        />
      </View>
    </>
  );
};

/** The weekly schedule: which blocks an ordinary week is made of, seen at once and changed one by one. */
export const WeekPlanScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const {rules, examples, addExamples} = useWeekPlan(today);
  const daysText = useDaysText();
  const {timesOf, lengthOf} = useBlockTimes();
  const categoryOf = useTimeCategories();
  return (
    <PrimaryView colors={colors} useBottomPadding={false}>
      <AppBar variant="pushed" title={t('schedule.weekPlan')} onBack={goBack} />
      {rules === null ? null : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page} testID="week-plan-page">
          {rules.length === 0 ? (
            <>
              <PrimaryText token="body" style={styles.words}>
                {t('schedule.weekIntro')}
              </PrimaryText>
              <FirstWeek examples={examples} onAdd={addExamples} />
            </>
          ) : (
            <>
              <WeekPicture rules={rules} today={today} />
              <ListSection title={t('schedule.yourBlocks')}>
                {rules.map(rule => {
                  const icon = categoryOf(rule.categoryId)?.icon;
                  return (
                    <Row
                      key={rule.id}
                      icon={icon ? undefined : 'layers'}
                      dynamicIcon={icon || undefined}
                      tint={rule.color}
                      title={rule.title}
                      subtitle={[daysText(rule.days), timesOf(rule)].join(' · ')}
                      value={lengthOf(rule)}
                      onPress={() => navigate('BlockRuleScreen', {ruleId: rule.id})}
                      testID={`rule-${rule.id}`}
                    />
                  );
                })}
                <Row
                  icon="plus"
                  tint={colors.accent}
                  title={t('schedule.addBlock')}
                  onPress={() => navigate('BlockRuleScreen', {})}
                  chevron={false}
                  testID="add-rule"
                />
              </ListSection>
              <PrimaryText token="meta" color={colors.secondaryText} style={styles.foot}>
                {t('schedule.weekFoot')}
              </PrimaryText>
            </>
          )}
        </ScrollView>
      )}
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  page: {paddingTop: SPACE.sm, paddingBottom: SPACE.xxl},
  words: {marginBottom: SPACE.lg},
  buttons: {gap: SPACE.sm, marginTop: SPACE.lg},
  foot: {marginTop: SPACE.md, marginHorizontal: SPACE.lg},
});
