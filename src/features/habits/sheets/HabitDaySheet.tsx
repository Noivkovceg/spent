import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {HabitState} from '../../../domain/habits';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {NOTE_MAX, readFigure, writeFigure} from '../habitInput';
import {useHabitWords} from '../hooks/useHabitWords';

type Choice = HabitState | 'nothing';

/** Everything that can be said of a habit's day: how it went or how much, skipped, and a note. */
export const HabitDaySheet: React.FC<SheetProps<'habit-day-sheet'>> = React.memo(({sheetId, payload}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {rhythm} = useHabitWords();
  const entry = payload?.entry;
  const isNumber = payload?.habit.kind === 'number';
  // A tap on a number opens this to give one; a yes or no is opened to say something other than what is there.
  const [choice, setChoice] = useState<Choice>(entry?.state ?? (isNumber ? 'done' : 'nothing'));
  const [figure, setFigure] = useState(entry?.state === 'done' ? writeFigure(entry.value) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const amount = readFigure(figure);
  const hide = useCallback(() => {
    void SheetManager.hide(sheetId);
  }, [sheetId]);

  if (!payload) {
    return null;
  }
  const {habit, day, onSay} = payload;
  const needsFigure = isNumber && choice === 'done';
  const save = () => {
    if (needsFigure && amount === null) {
      return;
    }
    // A note needs a day to stand on: on one with nothing said, it says it was missed.
    const state = choice === 'nothing' && note.trim() !== '' ? 'missed' : choice;
    onSay(
      state === 'nothing'
        ? null
        : {state, value: state === 'done' ? (isNumber ? (amount ?? 0) : 1) : 0, note: note.trim()},
    );
    hide();
  };

  return (
    <CustomBottomSheet
      sheetId={sheetId}
      header={{title: habit.title, showCloseButton: true, onClosePress: hide}}
      gestureEnabled>
      <View style={[gs.px20, gs.pb10]}>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.day}>
          {formatDisplayDate(day, 'weekdayLong')}
        </PrimaryText>
        <ChoiceChips<Choice>
          choices={[
            {key: 'done', label: isNumber ? t('habits.howMuch') : t('habits.done')},
            ...(isNumber ? [] : [{key: 'missed' as const, label: t('habits.missed')}]),
            {key: 'skipped', label: t('habits.skipped')},
            {key: 'nothing', label: t('habits.notSaid')},
          ]}
          value={choice}
          onChange={setChoice}
        />
        {needsFigure ? (
          <View style={styles.field}>
            <CustomInput
              colors={colors}
              input={figure}
              setInput={setFigure}
              label={habit.unit || t('habits.amountLabel')}
              keyboardType="decimal-pad"
              autoFocus
              maxLength={12}
              returnKeyType="done"
              onSubmitEditing={save}
              externalError={figure !== '' && amount === null ? t('habits.notANumber') : undefined}
              testID="habit-figure"
            />
            <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt5}>
              {rhythm(habit)}
            </PrimaryText>
          </View>
        ) : null}
        {choice === 'skipped' ? (
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.field}>
            {t('habits.skippedMeans')}
          </PrimaryText>
        ) : null}
        <View style={styles.field}>
          <CustomInput
            colors={colors}
            input={note}
            setInput={setNote}
            label={t('habits.noteLabel')}
            autoCapitalize="sentences"
            multiline
            maxLength={NOTE_MAX}
            testID="habit-day-note"
          />
        </View>
        <PrimaryButton
          onPress={save}
          colors={colors}
          buttonTitle={t('common.save')}
          disabled={needsFigure && amount === null}
        />
      </View>
    </CustomBottomSheet>
  );
});

const styles = StyleSheet.create({
  day: {marginBottom: SPACE.md},
  field: {marginBottom: SPACE.md},
});
