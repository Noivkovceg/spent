import React from 'react';
import {useTranslation} from 'react-i18next';
import type {Bound} from '../../../domain/habits';
import {SegmentedControl} from '../../../ui/molecules/SegmentedControl';

/** At most, or at least. */
export const DirectionField: React.FC<{value: Bound; onChange: (value: Bound) => void}> = ({value, onChange}) => {
  const {t} = useTranslation();
  return (
    <SegmentedControl<Bound>
      semantics="radio"
      options={[
        {key: 'atMost', label: t('review.atMost')},
        {key: 'atLeast', label: t('review.atLeast')},
      ]}
      value={value}
      onChange={onChange}
    />
  );
};
