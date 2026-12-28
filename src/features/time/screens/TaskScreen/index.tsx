import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {getTaskById} from '../../../../data/services/taskService';
import type {TaskData} from '../../../../domain/time';
import type {IsoDay} from '../../../../domain/types';
import {formatDate, parseDate, shiftIsoDay} from '../../../../domain/dates';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import type {HomeStackParamList} from '../../../../navigation/types';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ChoiceChips} from '../../../../ui/molecules/ChoiceChips';
import {RecordGate} from '../../../../ui/molecules/RecordGate';
import {useDiscardGuard} from '../../../../ui/hooks/useDiscardGuard';
import {useFormatDuration} from '../../../../ui/hooks/useFormatDuration';
import {useToday} from '../../../../ui/hooks/useFreshWhileFocused';
import {useRecord} from '../../../../ui/hooks/useRecord';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../../ui/globalStyles';
import {CategoryField} from '../../../../ui/molecules/CategoryField';
import {useTaskForm} from '../../hooks/useTaskForm';

type DayChoice = 'any' | 'today' | 'tomorrow' | 'other';

const TaskForm: React.FC<{task: TaskData | null}> = ({task}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const tomorrow = shiftIsoDay(today, 1);
  const formatDuration = useFormatDuration();
  const form = useTaskForm(task);
  const {plannedDay, setPlannedDay} = form;
  useDiscardGuard({
    title: form.title,
    note: form.note,
    category: form.category.categoryId,
    plannedDay,
  });

  const choice: DayChoice =
    plannedDay === null ? 'any' : plannedDay === today ? 'today' : plannedDay === tomorrow ? 'tomorrow' : 'other';
  const pickDay = () => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: plannedDay ? parseDate(plannedDay).toDate() : new Date(),
      mode: 'date',
      positiveButton: {label: t('common.ok'), textColor: colors.accent},
      negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) {
          setPlannedDay(formatDate(picked) as IsoDay); // formatDate's default shape is YYYY-MM-DD
        }
      },
    });
  };
  const chooseDay = (key: DayChoice) => {
    if (key === 'other') {
      pickDay();
      return;
    }
    setPlannedDay(key === 'any' ? null : key === 'today' ? today : tomorrow);
  };

  return (
    <PrimaryView colors={colors}>
      <AppBar
        variant="form"
        title={task ? t('tasks.editTitle') : t('tasks.addTitle')}
        leading="back"
        onLeading={() => goBack()}
      />
      <FormScroll
        footer={
          <PrimaryButton
            onPress={() => logRejection(form.save())}
            colors={colors}
            buttonTitle={task ? t('common.save') : t('tasks.add')}
            disabled={
              form.title.trim() === '' ||
              !expenseDescriptionSchema.isValid(form.title) ||
              !expenseDescriptionSchema.isValid(form.note)
            }
          />
        }>
        <CustomInput
          colors={colors}
          input={form.title}
          setInput={form.setTitle}
          label={t('tasks.titleLabel')}
          placeholder={t('tasks.titlePlaceholder')}
          autoFocus={!task}
          autoCapitalize="sentences"
          schema={expenseDescriptionSchema}
          returnKeyType="done"
          testID="task-title"
        />

        <PrimaryText token="meta" color={colors.secondaryText} style={styles.heading}>
          {t('tasks.dayLabel')}
        </PrimaryText>
        <ChoiceChips<DayChoice>
          choices={[
            {key: 'any', label: t('tasks.anyDay')},
            {key: 'today', label: t('time.today')},
            {key: 'tomorrow', label: t('tasks.tomorrow')},
            {
              key: 'other',
              label:
                choice === 'other' && plannedDay
                  ? formatDisplayDate(plannedDay, 'weekdayDayMonth')
                  : t('tasks.pickDay'),
            },
          ]}
          value={choice}
          onChange={chooseDay}
        />

        <CategoryField
          categories={form.category.categories}
          selected={form.category.selected}
          fromHistory={form.category.fromHistory}
          onSelect={form.category.toggle}
        />

        <View style={gs.mt10}>
          <CustomInput
            colors={colors}
            input={form.note}
            setInput={form.setNote}
            label={t('tasks.noteLabel')}
            placeholder={t('tasks.notePlaceholder')}
            autoCapitalize="sentences"
            schema={expenseDescriptionSchema}
            multiline
          />
        </View>

        {form.spentMs ? (
          <PrimaryText token="body" color={colors.secondaryText} style={gs.mt10}>
            {t('tasks.timeSoFar', {length: formatDuration(form.spentMs)})}
          </PrimaryText>
        ) : null}
        {task ? (
          <View style={styles.remove}>
            <PrimaryButton
              onPress={() => logRejection(form.remove())}
              colors={colors}
              buttonTitle={t('tasks.delete')}
              variant="dangerText"
              icon="trash-2"
            />
          </View>
        ) : null}
      </FormScroll>
    </PrimaryView>
  );
};

const SavedTask: React.FC<{taskId: string}> = ({taskId}) => {
  const state = useRecord(taskId, getTaskById);
  return <RecordGate state={state}>{task => <TaskForm task={task} />}</RecordGate>;
};

/** Something to do: its name, the day it is for, its category and a note. */
export const TaskScreen = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'TaskScreen'>>().params;
  return params?.taskId ? <SavedTask taskId={params.taskId} /> : <TaskForm task={null} />;
};

const styles = StyleSheet.create({
  heading: {marginTop: SPACE.md, marginBottom: 6},
  remove: {marginTop: SPACE.lg},
});
