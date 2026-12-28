import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {MAX_NOTE} from '../../../domain/limits';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface Words {
  wentWell: string;
  toChange: string;
}

/** The two questions of a review the app cannot answer. */
export const OwnWords: React.FC<{words: Words; onChange: (patch: Partial<Words>) => void}> = ({words, onChange}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <View>
      <CustomInput
        colors={colors}
        input={words.wentWell}
        setInput={wentWell => onChange({wentWell})}
        label={t('review.wentWell')}
        placeholder={t('review.wentWellHint')}
        autoCapitalize="sentences"
        maxLength={MAX_NOTE}
        multiline
        testID="went-well"
      />
      <CustomInput
        colors={colors}
        input={words.toChange}
        setInput={toChange => onChange({toChange})}
        label={t('review.toChange')}
        placeholder={t('review.toChangeHint')}
        autoCapitalize="sentences"
        maxLength={MAX_NOTE}
        multiline
        testID="to-change"
      />
    </View>
  );
};
