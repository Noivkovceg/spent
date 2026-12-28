import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {getBlockRules} from '../../../../data/services/blockService';
import {NO_DAYS} from '../../../../domain/weekdays';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import type {HomeStackParamList} from '../../../../navigation/types';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import {useAppSelector} from '../../../../store/hooks';
import {selectUserId} from '../../../../store/slices/userIdSlice';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {CategoryField} from '../../../../ui/molecules/CategoryField';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../../ui/globalStyles';
import {ClockField} from '../../components/ClockField';
import {ColorField} from '../../components/ColorField';
import {WeekdayChips} from '../../components/WeekdayChips';
import {useBlockRuleForm, type RuleSubject} from '../../hooks/useBlockRuleForm';
import {useBlockTimes} from '../../hooks/useBlockTimes';

type Params = HomeStackParamList['BlockRuleScreen'];

const RuleForm: React.FC<{subject: RuleSubject; params: Params}> = ({subject, params}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const {lastsOf} = useBlockTimes();
  const form = useBlockRuleForm(subject, params ?? {}, today);
  const {title, color, days, startMinute, endMinute, category} = form;
  const {rule} = subject;
  useDiscardGuard({title, color, days, startMinute, endMinute, category: category.categoryId});
  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={rule ? t('schedule.editRule') : t('schedule.newRule')}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            onPress={() => logRejection(form.save())}
            colors={colors}
            buttonTitle={rule ? t('common.save') : t('common.add')}
            disabled={!form.ready || !expenseDescriptionSchema.isValid(title)}
          />
        }>
        {rule && rule.fromDay < today ? (
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.first}>
            {t('schedule.fromToday')}
          </PrimaryText>
        ) : null}
        <CustomInput
          colors={colors}
          input={title}
          setInput={form.setTitle}
          label={t('schedule.nameLabel')}
          placeholder={t('schedule.namePlaceholder')}
          autoFocus={!rule}
          autoCapitalize="sentences"
          schema={expenseDescriptionSchema}
          returnKeyType="done"
          testID="block-title"
        />
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.heading}>
          {t('schedule.daysLabel')}
        </PrimaryText>
        <WeekdayChips days={days} onChange={form.setDays} />
        {days === NO_DAYS ? (
          <PrimaryText token="meta" color={colors.error} accessibilityLiveRegion="polite" style={styles.under}>
            {t('schedule.noDays')}
          </PrimaryText>
        ) : null}
        <View style={styles.times}>
          <ClockField
            label={t('schedule.starts')}
            minute={startMinute}
            onChange={form.setStartMinute}
            testID="block-starts"
          />
          <ClockField label={t('schedule.ends')} minute={endMinute} onChange={form.setEndMinute} testID="block-ends" />
        </View>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.under}>
          {lastsOf({startMinute, endMinute})}
        </PrimaryText>
        <View style={styles.colour}>
          <ColorField color={color} onChange={form.setColor} />
        </View>
        <CategoryField
          categories={category.categories}
          selected={category.selected}
          fromHistory={category.fromHistory}
          onSelect={category.toggle}
        />
        {rule ? (
          <View style={styles.note}>
            <PrimaryButton
              onPress={() => logRejection(form.remove())}
              colors={colors}
              buttonTitle={t('schedule.removeRule')}
              variant="dangerText"
              icon="trash-2"
            />
          </View>
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

/** One line of the weekly schedule: what it is called, on which days, from when to when. */
export const BlockRuleScreen = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'BlockRuleScreen'>>().params;
  const userId = useAppSelector(selectUserId);
  const load = useCallback(
    async (id: string): Promise<RuleSubject | null> => {
      const rules = await getBlockRules(userId);
      const rule = rules.find(one => one.id === id) ?? null;
      return id !== '' && rule === null ? null : {rule, rules};
    },
    [userId],
  );
  const state = useRecord(params?.ruleId ?? '', load);
  return <RecordGate state={state}>{subject => <RuleForm subject={subject} params={params} />}</RecordGate>;
};

const styles = StyleSheet.create({
  heading: {marginTop: SPACE.md, marginBottom: SPACE.sm},
  times: {flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.lg},
  under: {marginTop: SPACE.sm},
  colour: {marginTop: SPACE.lg},
  first: {marginBottom: SPACE.lg},
  note: {marginTop: SPACE.lg},
});
