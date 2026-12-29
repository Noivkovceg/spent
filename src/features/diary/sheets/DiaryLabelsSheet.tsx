import React, {useCallback, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {MAX_LABEL, MAX_LABELS, tidyLabel, tidyLabels} from '../../../domain/diary';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {RADIUS, SPACE, gs} from '../../../ui/globalStyles';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The labels of an entry: those used before to tap, and a new one to write. Each tap counts at once. */
export const DiaryLabelsSheet: React.FC<SheetProps<'diary-labels-sheet'>> = React.memo(({sheetId, payload}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [chosen, setChosen] = useState<readonly string[]>(payload?.chosen ?? []);
  const [made, setMade] = useState<readonly string[]>([]);
  const [writing, setWriting] = useState('');
  const hide = useCallback(() => {
    void SheetManager.hide(sheetId);
  }, [sheetId]);
  if (!payload) {
    return null;
  }
  const {known, onChange} = payload;
  const choose = (labels: readonly string[]) => {
    const next = tidyLabels(labels);
    setChosen(next);
    onChange(next);
  };
  const isOn = (label: string): boolean => chosen.some(on => same(on, label));
  const all = tidyLabels([...payload.chosen, ...known, ...made]);
  const add = () => {
    const label = tidyLabel(writing);
    setWriting('');
    if (label === '' || isOn(label)) {
      return;
    }
    // As it was written before, so that "ideas" does not stand beside "Ideas".
    const before = all.find(other => same(other, label));
    if (before === undefined) {
      setMade(was => [...was, label]);
    }
    choose([...chosen, before ?? label]);
  };
  const full = chosen.length >= MAX_LABELS;

  return (
    <CustomBottomSheet
      sheetId={sheetId}
      header={{title: t('diary.labels'), showCloseButton: true, onClosePress: hide}}
      gestureEnabled>
      <View style={[gs.px20, gs.pb10]}>
        {all.length > 0 ? (
          <View style={styles.chips}>
            {all.map(label => {
              const on = isOn(label);
              const ink = on ? colors.onAccent : colors.primaryText;
              return (
                <Pressable
                  key={label.toLowerCase()}
                  onPress={() => choose(on ? chosen.filter(other => !same(other, label)) : [...chosen, label])}
                  disabled={!on && full}
                  accessibilityRole="checkbox"
                  accessibilityState={{checked: on, disabled: !on && full}}
                  accessibilityLabel={label}
                  hitSlop={SLOP}
                  style={[styles.chip, {backgroundColor: on ? colors.accent : colors.controlFill}]}>
                  <Icon name={on ? 'check' : 'tag'} size={14} color={ink} />
                  <PrimaryText token="meta" weight="semibold" color={ink} style={gs.flexShrink}>
                    {label}
                  </PrimaryText>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <PrimaryText token="meta" color={colors.secondaryText} style={styles.hint}>
            {t('diary.labelsHint')}
          </PrimaryText>
        )}
        <CustomInput
          colors={colors}
          input={writing}
          setInput={setWriting}
          placeholder={t('diary.newLabel')}
          leading="plus"
          autoCapitalize="sentences"
          maxLength={MAX_LABEL}
          disabled={full}
          returnKeyType="next"
          onSubmitEditing={add}
          onBlur={add}
          testID="new-label"
        />
        <View style={styles.done}>
          <PrimaryButton
            onPress={() => {
              add();
              hide();
            }}
            colors={colors}
            buttonTitle={t('common.done')}
          />
        </View>
      </View>
    </CustomBottomSheet>
  );
});

const SLOP = {top: 4, bottom: 4};

const styles = StyleSheet.create({
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginBottom: SPACE.md},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 40,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.full,
  },
  hint: {marginBottom: SPACE.md},
  done: {marginTop: SPACE.md},
});
