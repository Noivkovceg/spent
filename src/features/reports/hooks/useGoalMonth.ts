import {shiftIsoDay} from '../../../domain/dates';
import {periodKeyOf} from '../../../domain/period';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

/** A goal set in a month's last week is for the month to come. */
const AHEAD_DAYS = 7;

/** The month a goal set now would be for. */
export const useGoalMonth = (): string => periodKeyOf(shiftIsoDay(useToday(), AHEAD_DAYS), useMonthStartDay());
