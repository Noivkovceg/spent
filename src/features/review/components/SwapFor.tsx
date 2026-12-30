import React from 'react';
import {View} from 'react-native';
import {periodKeyOf, shiftPeriodKey} from '../../../domain/period';
import {paidThings, swappable} from '../../../domain/swap';
import {titleKey} from '../../../domain/titleKey';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {gs} from '../../../ui/globalStyles';
import {useMonthFacts} from '../hooks/useMonthFacts';
import {useMonthGoals} from '../hooks/useMonthGoals';
import {SwapCard} from './SwapCard';

/** The review's swap, on the page of one thing paid for: it begins with that thing. Nothing for one bought too seldom. */
export const SwapFor: React.FC<{name: string; yearMonth: string}> = ({name, yearMonth}) => {
  const facts = useMonthFacts(yearMonth);
  const next = shiftPeriodKey(periodKeyOf(useToday(), useMonthStartDay()), 1);
  const goals = useMonthGoals(next);
  const known = facts ? swappable(paidThings(facts.paid)).find(thing => titleKey(thing.name) === titleKey(name)) : null;
  return facts && goals && known ? (
    <View style={gs.mt15}>
      <SwapCard
        key={`${known.name} ${yearMonth}`}
        rows={facts.paid}
        month={next}
        goals={goals}
        startWith={known.name}
      />
    </View>
  ) : null;
};
