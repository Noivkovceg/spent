import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {logRejection} from '../../../platform/errorLog';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {IconButton} from '../../../ui/atoms/IconButton';
import {ChoiceChips} from '../../../ui/molecules/ChoiceChips';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE, gs} from '../../../ui/globalStyles';

type QuickDay = 'any' | 'today' | 'tomorrow';

interface QuickAddProps {
  /** Resolves false when it was not saved: the words stay in the field. */
  onAdd: (title: string, day: QuickDay) => Promise<boolean>;
  maxLength: number;
}

/** A line to write tasks into, one after another: the keyboard stays open for the next. */
export const QuickAdd: React.FC<QuickAddProps> = ({onAdd, maxLength}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<QuickDay>('any');
  const [saving, setSaving] = useState(false);
  const words = title.trim();
  const add = async () => {
    if (words === '' || saving) {
      return;
    }
    setSaving(true);
    if (await onAdd(words, day)) {
      setTitle('');
    }
    setSaving(false);
  };
  const submit = () => logRejection(add());
  return (
    <View>
      <View style={styles.line}>
        <View style={gs.flex1}>
          <CustomInput
            colors={colors}
            input={title}
            setInput={setTitle}
            label={t('tasks.quickLabel')}
            placeholder={t('tasks.titlePlaceholder')}
            autoCapitalize="sentences"
            maxLength={maxLength}
            returnKeyType="next"
            onSubmitEditing={submit}
            testID="quick-add"
          />
        </View>
        {words === '' ? null : (
          <View style={styles.button}>
            <IconButton
              icon="plus"
              color={colors.accent}
              accessibilityLabel={t('tasks.add')}
              onPress={submit}
              testID="quick-add-button"
            />
          </View>
        )}
      </View>
      {words === '' ? null : (
        <View style={styles.days}>
          <ChoiceChips<QuickDay>
            choices={[
              {key: 'any', label: t('tasks.anyDay')},
              {key: 'today', label: t('time.today')},
              {key: 'tomorrow', label: t('tasks.tomorrow')},
            ]}
            value={day}
            onChange={setDay}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  line: {flexDirection: 'row', alignItems: 'flex-end', gap: SPACE.xs},
  button: {paddingBottom: SPACE.xs},
  days: {marginTop: SPACE.sm},
});
