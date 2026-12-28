import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {getBlockRules, getBlocks} from '../../../../data/services/blockService';
import {minuteOf} from '../../../../domain/dayLayout';
import {toDayKey} from '../../../../domain/dates';
import type {IsoDay} from '../../../../domain/types';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import type {HomeStackParamList} from '../../../../navigation/types';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import {useAppSelector} from '../../../../store/hooks';
import {selectUserId} from '../../../../store/slices/userIdSlice';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {CategoryField} from '../../../../ui/molecules/CategoryField';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {Row} from '../../../../ui/molecules/Row';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../../ui/globalStyles';
import {ClockField} from '../../components/ClockField';
import {ColorField} from '../../components/ColorField';
import {useBlockForm, type BlockSubject} from '../../hooks/useBlockForm';

type Params = HomeStackParamList['BlockScreen'];

const BlockForm: React.FC<{subject: BlockSubject; params: Params}> = ({subject, params}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const formatDuration = useFormatDuration();
  const {rule, block, rules} = subject;
  const day: IsoDay = block?.day ?? params.day;
  const form = useBlockForm(day, subject, params.startMinute);
  const {title, color, category, startAt, endAt, planned} = form;
  useDiscardGuard({title, color, startAt, endAt, category: category.categoryId});

  const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');
  /** Named only where it is not the day the page is about: a night ends on the next one. */
  const otherDay = (moment: number): string | undefined =>
    toDayKey(new Date(moment)) === day ? undefined : formatDisplayDate(new Date(moment), 'weekdayShort');
  const skipped = block?.skipped === true;
  // One of each name, the way it is called now.
  const kinds = rule || block ? [] : [...new Map(rules.map(one => [one.title, one])).values()];
  const goesOn = rule !== null && (rule.untilDay === null || rule.untilDay >= today);

  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={rule ? rule.title : block ? t('schedule.editRule') : t('schedule.newBlock')}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            onPress={() => logRejection(form.save())}
            colors={colors}
            buttonTitle={rule || block ? t('common.save') : t('common.add')}
            disabled={title.trim() === '' || !expenseDescriptionSchema.isValid(title)}
          />
        }>
        <PrimaryText token="body" weight="semibold">
          {formatDisplayDate(day, 'weekdayLong')}
        </PrimaryText>
        {planned ? (
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.planned}>
            {skipped
              ? t('schedule.wasSkipped')
              : t('schedule.plannedFor', {
                  times: t('time.fromTo', {from: clock(planned.start), to: clock(planned.end)}),
                })}
          </PrimaryText>
        ) : (
          <>
            {kinds.length > 0 ? (
              <>
                <PrimaryText token="meta" color={colors.secondaryText} style={styles.heading}>
                  {t('schedule.sameAs')}
                </PrimaryText>
                <View style={styles.kinds}>
                  {kinds.map(kind => (
                    <Pill
                      key={kind.id}
                      tone={kind.title === title ? 'primary' : 'quiet'}
                      label={kind.title}
                      onPress={() => form.beLike(kind)}
                      testID={`kind-${kind.id}`}
                    />
                  ))}
                </View>
              </>
            ) : null}
            <View style={styles.name}>
              <CustomInput
                colors={colors}
                input={title}
                setInput={form.setTitle}
                label={t('schedule.nameLabel')}
                placeholder={t('schedule.namePlaceholder')}
                autoCapitalize="sentences"
                schema={expenseDescriptionSchema}
                returnKeyType="done"
                testID="block-title"
              />
            </View>
          </>
        )}

        <View style={styles.times}>
          <ClockField
            label={t('schedule.starts')}
            minute={minuteOf(startAt)}
            day={otherDay(startAt)}
            onChange={form.pickStart}
            testID="block-starts"
          />
          <ClockField
            label={t('schedule.ends')}
            minute={minuteOf(endAt)}
            day={otherDay(endAt)}
            onChange={form.setEndMinute}
            testID="block-ends"
          />
        </View>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.lasts}>
          {t('schedule.lasts', {length: formatDuration(endAt - startAt)})}
        </PrimaryText>

        {rule ? (
          <ListSection style={styles.section}>
            {skipped ? null : (
              <Row
                icon="x"
                title={t('schedule.didNotHappen')}
                onPress={() => logRejection(form.skip())}
                chevron={false}
                testID="block-skip"
              />
            )}
            {block ? (
              <Row
                icon="undo-2"
                title={skipped ? t('schedule.happenedAfterAll') : t('schedule.backToPlan')}
                onPress={() => logRejection(form.backToPlan())}
                chevron={false}
                testID="block-reset"
              />
            ) : null}
            {goesOn ? (
              <Row
                icon="layers"
                title={t('schedule.changeWeek')}
                onPress={() => navigate('BlockRuleScreen', {ruleId: rule.id})}
                testID="block-rule"
              />
            ) : null}
          </ListSection>
        ) : (
          <>
            <View style={styles.colour}>
              <ColorField color={color} onChange={form.setColor} />
            </View>
            <CategoryField
              categories={category.categories}
              selected={category.selected}
              fromHistory={category.fromHistory}
              onSelect={category.toggle}
            />
            {block ? (
              <View style={styles.section}>
                <PrimaryButton
                  onPress={() => logRejection(form.remove())}
                  colors={colors}
                  buttonTitle={t('schedule.deleteBlock')}
                  variant="dangerText"
                  icon="trash-2"
                />
              </View>
            ) : null}
          </>
        )}
      </FormScroll>
    </PrimaryView>
  );
};

/** A time block on one day: what it really was, or one more for that day alone. */
export const BlockScreen = () => {
  const {params} = useRoute<RouteProp<HomeStackParamList, 'BlockScreen'>>();
  const {day, blockId, ruleId} = params;
  const userId = useAppSelector(selectUserId);
  const load = useCallback(async (): Promise<BlockSubject | null> => {
    const [rules, blocks] = await Promise.all([getBlockRules(userId), getBlocks(userId, day, day)]);
    const block =
      blocks.find(one =>
        blockId ? one.id === blockId : one.ruleId === ruleId && one.day === day && Boolean(ruleId),
      ) ?? null;
    const of = block?.ruleId ?? ruleId;
    const rule = rules.find(one => one.id === of) ?? null;
    const gone = (blockId && !block) || (of && !rule);
    return gone ? null : {rule, block, rules};
  }, [userId, day, blockId, ruleId]);
  const state = useRecord([day, blockId, ruleId].join(' '), load);
  return <RecordGate state={state}>{subject => <BlockForm subject={subject} params={params} />}</RecordGate>;
};

const styles = StyleSheet.create({
  planned: {marginTop: 2},
  heading: {marginTop: SPACE.md, marginBottom: SPACE.sm},
  kinds: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.md},
  name: {marginTop: SPACE.md},
  times: {flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.lg},
  lasts: {marginTop: SPACE.sm},
  section: {marginTop: SPACE.lg},
  colour: {marginTop: SPACE.lg},
});
