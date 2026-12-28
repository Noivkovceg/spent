import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {CategoryData} from '../../../domain/types';
import {expenseDescriptionSchema} from '../../../i18n/validationSchema';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import {Pill} from '../../../ui/atoms/Pill';
import {CategoryQuickPick} from '../../../ui/molecules/CategoryQuickPick';
import {SegmentedControl} from '../../../ui/molecules/SegmentedControl';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';

type About = 'one' | 'category';

interface SubjectFieldProps {
  about: About;
  onAbout: (about: About) => void;
  title: string;
  onTitle: (title: string) => void;
  /** What there was most of lately, offered while the field is empty. */
  suggestions: readonly string[];
  categories: readonly CategoryData[];
  category: CategoryData | undefined;
  onCategory: (id: string) => void;
}

/** What a goal is about: one thing by its name, or everything in a category. */
export const SubjectField: React.FC<SubjectFieldProps> = ({
  about,
  onAbout,
  title,
  onTitle,
  suggestions,
  categories,
  category,
  onCategory,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <>
      <SegmentedControl<About>
        semantics="radio"
        options={[
          {key: 'one', label: t('review.oneThing')},
          {key: 'category', label: t('review.wholeCategory')},
        ]}
        value={about}
        onChange={onAbout}
      />
      <View style={styles.field}>
        {about === 'one' ? (
          <>
            <CustomInput
              colors={colors}
              input={title}
              setInput={onTitle}
              label={t('review.subjectLabel')}
              placeholder={t('review.subjectHint')}
              autoCapitalize="sentences"
              schema={expenseDescriptionSchema}
              testID="goal-title"
            />
            {title === '' && suggestions.length > 0 ? (
              <View style={styles.suggestions}>
                {suggestions.map(one => (
                  <Pill key={one} tone="quiet" label={one} onPress={() => onTitle(one)} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <CategoryQuickPick categories={categories} selected={category} onSelect={({id}) => onCategory(id)} />
        )}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  field: {marginTop: SPACE.md},
  // 12 between the lines keeps the pills' 48 targets apart.
  suggestions: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.sm, rowGap: SPACE.md, paddingVertical: 6},
});
