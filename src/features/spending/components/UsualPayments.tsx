import React from 'react';
import {ScrollView, StyleSheet, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Amount} from '../../../ui/atoms/Amount';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {UsualPayment} from '../../../domain/usualPayments';
import {gs} from '../../../ui/globalStyles';

interface UsualPaymentsProps {
  /** The likeliest first (domain/usualPayments). */
  payments: readonly UsualPayment[];
  /** The one the form is filled with, until something in it is changed by hand. */
  chosen: UsualPayment | null;
  onChoose: (payment: UsualPayment) => void;
}

/** What this person pays for again and again, in one row that scrolls: a tap fills the form in. */
export const UsualPayments: React.FC<UsualPaymentsProps> = ({payments, chosen, onChoose}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  return (
    <View testID="usual-payments">
      <PrimaryText token="meta" color={colors.secondaryText} style={gs.mb6}>
        {t('transaction.usualLabel')}
      </PrimaryText>
      {/* "handled": the amount has the keyboard up, and the first tap must reach the chip. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {payments.map(payment => {
          const {title} = payment;
          const amount = formatAmount(payment.amount);
          const selected = payment === chosen;
          return (
            <TouchableOpacity
              key={title}
              onPress={() => onChoose(payment)}
              accessibilityRole="button"
              accessibilityState={{selected}}
              accessibilityLabel={t('transaction.usualSpoken', {title, amount})}
              activeOpacity={0.7}
              style={[
                gs.rowCenter,
                gs.gap6,
                gs.px14,
                gs.mr8,
                gs.mb8,
                gs.roundedFull,
                styles.chip,
                {backgroundColor: selected ? colors.accent : colors.secondaryAccent},
              ]}>
              {/* The title gives way, never the amount. */}
              <PrimaryText
                token="meta"
                numberOfLines={1}
                style={gs.maxW220}
                weight={selected ? 'semibold' : 'regular'}
                color={selected ? colors.onAccent : colors.primaryText}>
                {title}
              </PrimaryText>
              <PrimaryText token="meta" color={selected ? colors.onAccent : colors.secondaryText}>
                ·
              </PrimaryText>
              <Amount token="meta" color={selected ? colors.onAccent : colors.secondaryText}>
                {amount}
              </Amount>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({chip: {minHeight: 48}});
