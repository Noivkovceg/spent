import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {getTimeEntryById} from '../../../../data/services/timeService';
import {applyTimerActions} from '../../../../data/services/timerActions';
import {canGoOn, durationOf, type Span, type TimeEntryData} from '../../../../domain/time';
import type {IsoDay} from '../../../../domain/types';
import {todayIsoDay} from '../../../../domain/dates';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import {logRejection} from '../../../../platform/errorLog';
import {goBack, navigate} from '../../../../platform/navigationUtils';
import type {HomeStackParamList} from '../../../../navigation/types';
import {Amount} from '../../../../ui/atoms/Amount';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {Pill} from '../../../../ui/atoms/Pill';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ListSection} from '../../../../ui/molecules/ListSection';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {Row} from '../../../../ui/molecules/Row';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useFormatAmount} from '../../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useNow} from '../../../../ui/hooks/useNow';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {CategoryField} from '../../../../ui/molecules/CategoryField';
import {MomentField} from '../../../../ui/molecules/MomentField';
import {useTimeEntryForm} from '../../hooks/useTimeEntryForm';

/** What the screen is for: the timer just stopped without a name, one to correct, or a new one. */
type Purpose = 'finish' | 'edit' | 'add';

const TimeEntryForm: React.FC<{entry: TimeEntryData | null; purpose: Purpose; day: IsoDay; gap?: Span | null}> = ({
  entry,
  purpose,
  day,
  gap = null,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  const form = useTimeEntryForm(entry, day, gap);
  const {times} = form;
  const now = useNow(times.endAt === null ? 1000 : null);
  useDiscardGuard({title: form.title, category: form.category.categoryId, ...times});

  // Pressed Stop by mistake: seen at once on the page a stop opens, and with the times on any other.
  const goOn =
    entry && times.endAt !== null && canGoOn(entry, now) && !form.timeError ? (
      <View style={styles.beside}>
        <PrimaryText token="body" color={colors.secondaryText} style={gs.flexShrink}>
          {t('time.notOver')}
        </PrimaryText>
        <Pill tone="quiet" icon="play" label={t('time.goOn')} onPress={() => logRejection(form.goOn())} />
      </View>
    ) : null;

  const barTitle =
    purpose === 'finish' ? t('time.finishTitle') : purpose === 'edit' ? t('time.editTitle') : t('time.addTitle');

  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={barTitle}
        leading={purpose === 'finish' ? 'close' : 'back'}
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            onPress={() => logRejection(form.save())}
            colors={colors}
            buttonTitle={t('common.save')}
            disabled={form.timeError !== undefined || !expenseDescriptionSchema.isValid(form.title)}
          />
        }>
        {purpose === 'finish' ? goOn : null}
        <CustomInput
          colors={colors}
          input={form.title}
          setInput={form.setTitle}
          label={t('time.titleLabel')}
          placeholder={t('time.titlePlaceholder')}
          autoFocus={purpose !== 'edit'}
          autoCapitalize="sentences"
          schema={expenseDescriptionSchema}
          returnKeyType="done"
          testID="time-title"
        />
        {form.suggestions.length > 0 ? (
          <View style={styles.suggestions}>
            {form.suggestions.map(item => (
              <Pill
                key={item.title}
                tone="quiet"
                icon={item.taskId ? 'list-checks' : undefined}
                label={item.title}
                onPress={() => form.pickSuggestion(item)}
              />
            ))}
          </View>
        ) : null}

        <CategoryField
          categories={form.category.categories}
          selected={form.category.selected}
          fromHistory={form.category.fromHistory}
          onSelect={form.category.toggle}
        />

        <MomentField label={t('time.started')} value={times.startAt} onChange={form.setStartAt} testID="time-start" />
        {times.endAt === null ? (
          <View style={styles.beside}>
            <PrimaryText token="body" color={colors.secondaryText} style={gs.flexShrink}>
              {t('time.stillRunning')}
            </PrimaryText>
            <Pill tone="quiet" icon="square" label={t('time.stopNow')} onPress={form.stopNow} />
          </View>
        ) : (
          <MomentField
            label={t('time.ended')}
            value={times.endAt}
            onChange={form.setEndAt}
            error={form.timeError}
            testID="time-end"
          />
        )}
        {times.endAt === null && form.timeError ? (
          <PrimaryText token="meta" color={colors.error} accessibilityLiveRegion="polite" style={gs.mt6}>
            {form.timeError}
          </PrimaryText>
        ) : null}

        {purpose === 'edit' ? goOn : null}

        <View style={[styles.total, {backgroundColor: colors.accentSoft}]}>
          <PrimaryText token="body" weight="medium" color={colors.onAccentSoft} style={gs.flexShrink}>
            {t(times.endAt === null ? 'time.soFar' : 'time.lasted')}
          </PrimaryText>
          <Amount token="barTitle" weight="semibold" color={colors.onAccentSoft}>
            {form.timeError ? '–' : formatDuration(durationOf(times, now))}
          </Amount>
        </View>

        {form.paid.length > 0 ? (
          <ListSection title={t('time.paidDuring')}>
            {form.paid.map(expense => (
              <Row
                key={expense.id}
                icon="wallet"
                title={expense.title}
                amount={formatAmount(expense.amount)}
                onPress={() => navigate('UpdateTransactionScreen', {expenseId: expense.id})}
                chevron={false}
              />
            ))}
          </ListSection>
        ) : null}

        {entry ? (
          <View style={styles.remove}>
            <PrimaryButton
              onPress={() => logRejection(form.remove())}
              colors={colors}
              buttonTitle={t('time.delete')}
              variant="dangerText"
              icon="trash-2"
            />
          </View>
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

/** The entry, once anything pressed on the timer widget is saved: it may have started or stopped this one. */
const loadEntry = async (id: string): Promise<TimeEntryData | null> => {
  await applyTimerActions();
  return getTimeEntryById(id);
};

const SavedEntry: React.FC<{entryId: string; finish: boolean}> = ({entryId, finish}) => {
  const state = useRecord(entryId, loadEntry);
  return (
    <RecordGate state={state}>
      {entry => <TimeEntryForm entry={entry} purpose={finish ? 'finish' : 'edit'} day={todayIsoDay()} />}
    </RecordGate>
  );
};

/**
 * A stretch of time (Spent, stage 1): what it was, its category, and both its times, always open to
 * correction. After an untitled timer it asks "What was it?".
 */
export const TimeEntryScreen = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'TimeEntryScreen'>>().params;
  const gap =
    params?.startAt !== undefined && params.endAt !== undefined ? {start: params.startAt, end: params.endAt} : null;
  return params?.entryId ? (
    <SavedEntry entryId={params.entryId} finish={params.finish === true} />
  ) : (
    <TimeEntryForm entry={null} purpose="add" day={params?.day ?? todayIsoDay()} gap={gap} />
  );
};

const styles = StyleSheet.create({
  suggestions: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.sm},
  beside: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    marginTop: SPACE.lg,
  },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    marginTop: SPACE.lg,
    minHeight: 56,
    paddingHorizontal: SPACE.lg,
    borderRadius: 14,
  },
  remove: {marginTop: SPACE.lg},
});
