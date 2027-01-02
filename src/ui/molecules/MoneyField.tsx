import React, {forwardRef} from 'react';
import {StyleSheet, TextInput, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {AmountInput} from '../atoms/AmountInput';
import {Amount} from '../atoms/Amount';
import {Icon} from '../atoms/Icons';
import {PrimaryText} from '../atoms/PrimaryText';
import {useThemeColors} from '../hooks/useThemeColors';
import {useFormatAmount} from '../hooks/useFormatAmount';
import type {PaidInChoice} from '../hooks/usePaidIn';
import {gs} from '../globalStyles';

/** A rate may be a small part of one: a rouble in dinars. */
const RATE_DECIMALS = 6;

interface MoneyFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  paidIn: PaidInChoice;
  autoFocus: boolean;
  returnKeyType: 'next' | 'done';
  onSubmitEditing?: () => void;
  error?: string;
  /** Repeat is on: a rule keeps the user's own currency only, so the line says what it repeats as. */
  repeats: boolean;
}

/**
 * The amount of an entry, with its currency at the box's end. In another currency it also asks what one
 * of it is worth, and says what that comes to in the user's own: the figure every total counts.
 */
export const MoneyField = forwardRef<React.ElementRef<typeof TextInput>, MoneyFieldProps>(
  ({value, onChangeText, onBlur, paidIn, autoFocus, returnKeyType, onSubmitEditing, error, repeats}, ref) => {
    const {t} = useTranslation();
    const colors = useThemeColors();
    const formatAmount = useFormatAmount({evenHidden: true});
    const {currency, ownCode, rate} = paidIn;
    const code = currency?.code ?? ownCode;
    const own = paidIn.inOwn(value);
    const known = Number.isFinite(own) && own > 0;
    return (
      <View style={gs.mb10}>
        <AmountInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          autoFocus={autoFocus}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          label={t('transaction.amountLabel')}
          error={error}
          currency={currency}
          trailing={
            // A user from before currencies had codes has nothing to convert to.
            ownCode ? (
              <TouchableOpacity
                onPress={paidIn.pick}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel={t('paidIn.pickSpoken', {code})}
                testID="paid-in-pick"
                style={styles.pick}>
                <PrimaryText token="body" weight="medium">
                  {code}
                </PrimaryText>
                <Icon name="chevron-down" size={16} color={colors.secondaryText} />
              </TouchableOpacity>
            ) : undefined
          }
        />
        {currency ? (
          <>
            <AmountInput
              value={rate}
              onChangeText={paidIn.setRate}
              decimals={RATE_DECIMALS}
              returnKeyType="done"
              label={t('paidIn.rateLabel', {code: currency.code, own: ownCode})}
              style={gs.mt10}
              testID="paid-in-rate"
            />
            <View style={gs.mt5} accessibilityLiveRegion="polite" testID="paid-in-line">
              {known ? (
                <Amount token="meta" weight="medium" color={colors.secondaryText}>
                  {t(repeats ? 'paidIn.repeatsAs' : 'paidIn.countedAs', {amount: formatAmount(own)})}
                </Amount>
              ) : (
                <PrimaryText token="meta" color={colors.secondaryText}>
                  {t('paidIn.rateHint')}
                </PrimaryText>
              )}
            </View>
          </>
        ) : null}
      </View>
    );
  },
);

MoneyField.displayName = 'MoneyField';

const styles = StyleSheet.create({
  // The box is 48 high: the whole of its end is the button.
  pick: {flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 4, paddingLeft: 12},
});
