import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ListSection} from '../../../ui/molecules/ListSection';
import {ShareRow} from '../../../ui/molecules/ShareRow';
import {ShowAll} from '../../../ui/molecules/ShowAll';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatSpend} from '../../../ui/hooks/useFormatSpend';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {PaidFor} from '../../../domain/moneyReport';

interface PaidForListProps {
  title: string;
  things: readonly PaidFor[];
  /** Opens one; left out where there is nothing more to see. */
  onOpen?: (thing: PaidFor) => void;
}

/** How many show before "Show all". */
const FEW = 6;

/** Things paid for, the most money first: how often, what one came to, and what it was the month before. */
export const PaidForList: React.FC<PaidForListProps> = ({title, things, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const formatSpend = useFormatSpend();
  const categoryOf = useTimeCategories();
  const [all, setAll] = useState(false);
  const most = Math.max(1, ...things.map(({spent}) => spent));
  return (
    <>
      <ListSection title={title}>
        {(all ? things : things.slice(0, FEW)).map((thing, index) => {
          const category = categoryOf(thing.categoryId);
          const {key, name, count, spent, countBefore, spentBefore} = thing;
          return (
            <ShareRow
              key={key}
              index={index}
              icon={category?.icon || undefined}
              color={category?.color || colors.secondaryText}
              title={name}
              figure={formatSpend(spent).text}
              note={[
                t('timeReport.times', {count}),
                ...(count > 1 && spent > 0 ? [t('moneyReport.each', {amount: formatAmount(spent / count)})] : []),
              ].join(' · ')}
              noteEnd={countBefore > 0 ? t('timeReport.wasBefore', {length: formatSpend(spentBefore).text}) : undefined}
              share={Math.max(0, spent) / most}
              onPress={onOpen ? () => onOpen(thing) : undefined}
            />
          );
        })}
      </ListSection>
      <ShowAll total={things.length} few={FEW} all={all} onToggle={() => setAll(shown => !shown)} />
    </>
  );
};
