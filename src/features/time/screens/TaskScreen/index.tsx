import React, {useState} from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {getTaskById} from '../../../../data/services/taskService';
import {MINUTE_MS, type TaskData} from '../../../../domain/time';
import type {IsoDay} from '../../../../domain/types';
import {formatDate, parseDate, shiftIsoDay} from '../../../../domain/dates';
import {expenseDescriptionSchema} from '../../../../i18n/validationSchema';
import {formatDisplayDate} from '../../../../platform/dateFormat';
import {logRejection} from '../../../../platform/errorLog';
import {goBack} from '../../../../platform/navigationUtils';
import type {HomeStackParamList} from '../../../../navigation/types';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {FormScroll} from '../../../../ui/atoms/FormScroll';
import {IconButton} from '../../../../ui/atoms/IconButton';
import type {IconName} from '../../../../ui/atoms/IconRegistry';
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
import {FormPart, MoreParts} from '../../../../ui/molecules/FormPart';
import {LengthField} from '../../components/LengthField';
import {ReminderField} from '../../components/ReminderField';
import {RepeatField} from '../../components/RepeatField';
import {StepsField} from '../../components/StepsField';
import {TimeOfDayField} from '../../components/TimeOfDayField';
import {useTaskForm, type TaskOpening} from '../../hooks/useTaskForm';

type DayChoice = 'any' | 'today' | 'tomorrow' | 'other';

/** What can be said about a task beyond its name and day, in the order it is offered. */
const PARTS = ['time', 'length', 'repeat', 'reminder', 'steps', 'category', 'note'] as const;
type Part = (typeof PARTS)[number];
const PART_LABELS = {
  time: 'tasks.partTime',
  length: 'tasks.partLength',
  repeat: 'tasks.partRepeat',
  reminder: 'tasks.partReminder',
  steps: 'tasks.partSteps',
  category: 'tasks.partCategory',
  note: 'tasks.partNote',
} as const satisfies Record<Part, string>;
const PART_ICONS: Record<Part, IconName> = {
  time: 'clock',
  length: 'hourglass',
  repeat: 'repeat',
  reminder: 'bell',
  steps: 'list-checks',
  category: 'shapes',
  note: 'pencil',
};
/** The longest name: expenseDescriptionSchema's own. */
const MAX_STEP = 50;

const TaskForm: React.FC<{task: TaskData | null; opening?: TaskOpening}> = ({task, opening}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const tomorrow = shiftIsoDay(today, 1);
  const formatDuration = useFormatDuration();
  const form = useTaskForm(task, opening);
  const {plan, changePlan, plannedDay, setPlannedDay, steps, category} = form;
  const [opened, setOpened] = useState<ReadonlySet<Part>>(new Set());
  useDiscardGuard({
    title: form.title,
    note: form.note,
    category: category.categoryId,
    starred: form.starred,
    ...plan,
    // A saved task's steps are written as they are changed; a new one's would be lost.
    steps: task ? '' : steps.steps.map(step => step.title).join('\n'),
    pending: steps.pending,
  });

  const isSet: Record<Part, boolean> = {
    time: plan.startMinute !== null,
    length: plan.minutes !== null,
    repeat: plan.repeat !== null,
    reminder: plan.remindMinutes !== null,
    steps: steps.steps.length > 0,
    category: category.categoryId !== null,
    note: form.note !== '',
  };
  const shows = (part: Part): boolean => isSet[part] || opened.has(part);
  const open = (part: Part) => {
    setOpened(was => new Set(was).add(part));
    // A time, a repeat and a reminder are all on some day: today, until another is picked.
    if ((part === 'time' || part === 'repeat' || part === 'reminder') && plannedDay === null) {
      setPlannedDay(today);
    }
  };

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
    if (key === 'any') {
      // What needs a day folds away with it.
      setOpened(was => new Set([...was].filter(part => part !== 'time' && part !== 'repeat' && part !== 'reminder')));
    }
    setPlannedDay(key === 'any' ? null : key === 'today' ? today : tomorrow);
  };
  const spent = form.spentMs ? formatDuration(form.spentMs) : null;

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
        <View style={styles.name}>
          <View style={gs.flex1}>
            <CustomInput
              colors={colors}
              input={form.title}
              setInput={form.setTitle}
              label={t('tasks.titleLabel')}
              placeholder={t('tasks.titlePlaceholder')}
              autoFocus={!task && !opening?.title}
              autoCapitalize="sentences"
              schema={expenseDescriptionSchema}
              returnKeyType="done"
              testID="task-title"
            />
          </View>
          <View style={styles.star}>
            <IconButton
              icon="star"
              color={form.starred ? colors.accent : colors.secondaryText}
              accessibilityLabel={form.starred ? t('tasks.unstar') : t('tasks.star')}
              onPress={() => form.setStarred(!form.starred)}
              testID="task-star"
            />
          </View>
        </View>

        <FormPart label={t('tasks.dayLabel')}>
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
        </FormPart>

        {plannedDay !== null && shows('time') ? (
          <FormPart label={t('tasks.timeLabel')}>
            <TimeOfDayField
              day={plannedDay}
              value={plan.startMinute}
              onChange={startMinute => changePlan({startMinute})}
            />
          </FormPart>
        ) : null}
        {shows('length') ? (
          <FormPart label={t('tasks.lengthLabel')}>
            <LengthField value={plan.minutes} onChange={minutes => changePlan({minutes})} />
          </FormPart>
        ) : null}
        {plannedDay !== null && shows('repeat') ? (
          <FormPart label={t('tasks.repeatLabel')}>
            <RepeatField value={plan.repeat} onChange={repeat => changePlan({repeat})} day={plannedDay} />
          </FormPart>
        ) : null}
        {plannedDay !== null && shows('reminder') ? (
          <FormPart label={t('tasks.remindLabel')}>
            <ReminderField
              value={plan.remindMinutes}
              onChange={remindMinutes => changePlan({remindMinutes})}
              timed={plan.startMinute !== null}
            />
          </FormPart>
        ) : null}
        {shows('steps') ? (
          <FormPart label={t('tasks.stepsLabel')}>
            <StepsField
              steps={steps.steps}
              pending={steps.pending}
              onPending={steps.setPending}
              onAdd={() => logRejection(steps.add())}
              onToggle={step => logRejection(steps.toggle(step))}
              onRename={(step, title) => logRejection(steps.rename(step, title))}
              onRemove={step => logRejection(steps.remove(step))}
              maxLength={MAX_STEP}
              autoFocus={opened.has('steps')}
            />
          </FormPart>
        ) : null}
        {shows('category') ? (
          <CategoryField
            categories={category.categories}
            selected={category.selected}
            fromHistory={category.fromHistory}
            onSelect={category.toggle}
          />
        ) : null}
        {shows('note') ? (
          <View style={styles.note}>
            <CustomInput
              colors={colors}
              input={form.note}
              setInput={form.setNote}
              label={t('tasks.noteLabel')}
              placeholder={t('tasks.notePlaceholder')}
              autoCapitalize="sentences"
              autoFocus={opened.has('note')}
              schema={expenseDescriptionSchema}
              multiline
            />
          </View>
        ) : null}

        <MoreParts<Part>
          parts={PARTS.filter(part => !shows(part)).map(part => ({
            key: part,
            label: t(PART_LABELS[part]),
            icon: PART_ICONS[part],
          }))}
          onOpen={open}
        />

        {spent ? (
          <PrimaryText token="body" color={colors.secondaryText} style={styles.spent}>
            {plan.minutes === null
              ? t('tasks.timeSoFar', {length: spent})
              : t('tasks.timeSoFarOfPlanned', {length: spent, planned: formatDuration(plan.minutes * MINUTE_MS)})}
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

/** A step has no page of its own: a search that found one opens the task it belongs to. */
const loadTask = async (taskId: string): Promise<TaskData | null> => {
  const task = await getTaskById(taskId);
  return task?.parentId ? getTaskById(task.parentId) : task;
};

const SavedTask: React.FC<{taskId: string}> = ({taskId}) => {
  const state = useRecord(taskId, loadTask);
  return <RecordGate state={state}>{task => <TaskForm task={task} />}</RecordGate>;
};

/** Something to do: its name and its day first; its time, repeats, reminder, steps and the rest when wanted. */
export const TaskScreen = () => {
  const params = useRoute<RouteProp<HomeStackParamList, 'TaskScreen'>>().params;
  return params?.taskId ? <SavedTask taskId={params.taskId} /> : <TaskForm task={null} opening={params} />;
};

const styles = StyleSheet.create({
  name: {flexDirection: 'row', alignItems: 'flex-end', gap: SPACE.xs},
  star: {paddingBottom: SPACE.sm},
  note: {marginTop: SPACE.md},
  spent: {marginTop: SPACE.xl},
  remove: {marginTop: SPACE.lg},
});
