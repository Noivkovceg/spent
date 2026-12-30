import {useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {unitOf, type Figure} from '../../../domain/figures';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';

const DAY_MINUTES = 24 * 60;

/** How a figure's page names it, and says its values: over a stretch of days, and on one of them. */
export const useFigureWords = () => {
  const {t} = useTranslation();
  const formatAmount = useFormatAmount();
  const formatDuration = useFormatDuration();
  return useMemo(() => {
    const names: Record<Figure, string> = {
      payments: t('moneyReport.payments'),
      usual: t('moneyReport.usual'),
      emptyDays: t('moneyReport.emptyDays'),
      received: t('statDetail.received'),
      started: t('timeReport.started'),
      longest: t('timeReport.longest'),
      daysWith: t('timeReport.daysWith'),
      phone: t('statDetail.phone'),
      unlocks: t('statDetail.unlocks'),
      picked: t('screenTime.pickedUp'),
      put: t('screenTime.putDown'),
      away: t('screenTime.away'),
      habits: t('statDetail.habits'),
    };
    const say = (figure: Figure, value: number): string => {
      switch (unitOf(figure)) {
        case 'money':
          return formatAmount(value);
        case 'length':
          return formatDuration(value);
        case 'clock':
          return formatDisplayDate(new Date(2026, 0, 5, 0, Math.round(value) % DAY_MINUTES), 'time');
        case 'share':
          return t('trends.percent', {percent: Math.round(value * 100)});
        case 'days':
          return t('statDetail.days', {count: value});
        case 'count':
          return String(Math.round(value * 10) / 10);
      }
    };
    /** One day's habits are counted, not shared out. */
    const sayDay = (figure: Figure, value: number): string =>
      figure === 'habits' ? String(Math.round(value * 10) / 10) : say(figure, value);
    return {name: (figure: Figure): string => names[figure], say, sayDay};
  }, [t, formatAmount, formatDuration]);
};
