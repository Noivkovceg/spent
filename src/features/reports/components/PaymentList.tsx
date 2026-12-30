import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {ShowAll} from '../../../ui/molecules/ShowAll';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {dayOfPayment} from '../../../domain/moneyDetail';
import {momentOfPayment, type PaidRow} from '../../../domain/moneyReport';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {navigate} from '../../../platform/navigationUtils';

/** How many show before "Show all". */
const FEW = 8;

/** Payments with their day and time; a tap opens one to see or correct. */
export const PaymentList: React.FC<{title: string; payments: readonly PaidRow[]}> = ({title, payments}) => {
  const {t} = useTranslation();
  const formatAmount = useFormatAmount();
  const categoryOf = useTimeCategories();
  const [all, setAll] = useState(false);
  return (
    <>
      <ListSection title={title}>
        {(all ? payments : payments.slice(0, FEW)).map(payment => {
          const category = categoryOf(payment.categoryId);
          const moment = momentOfPayment(payment);
          return (
            <Row
              key={payment.id}
              icon={category ? undefined : 'wallet'}
              dynamicIcon={category?.icon || undefined}
              tint={category?.color}
              title={payment.title || category?.name || t('common.unknown')}
              subtitle={[
                formatDisplayDate(dayOfPayment(payment), 'weekdayDayMonth'),
                ...(moment === null ? [] : [formatDisplayDate(new Date(moment), 'time')]),
              ].join(' · ')}
              amount={formatAmount(payment.amount)}
              onPress={() => navigate('UpdateTransactionScreen', {expenseId: payment.id})}
              testID={`payment-${payment.id}`}
            />
          );
        })}
      </ListSection>
      <ShowAll total={payments.length} few={FEW} all={all} onToggle={() => setAll(shown => !shown)} />
    </>
  );
};
