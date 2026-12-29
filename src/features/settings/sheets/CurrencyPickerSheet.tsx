import {Keyboard, View, useWindowDimensions} from 'react-native';
import React, {useCallback, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager, SheetProps, ScrollView as SheetScrollView} from 'react-native-actions-sheet';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {PrimaryButton} from '../../../ui/atoms/PrimaryButton';
import {CurrencySymbolPicker} from '../../../ui/molecules/CurrencySymbolPicker';
import {CustomInput} from '../../../ui/atoms/CustomInput';
import currencies from '../../../../assets/jsons/currencies.json';
import {currenciesFirst, filterCurrencies, orderCurrencies} from '../../../domain/currencySearch';
import {getDeviceCurrencyCode} from '../../../platform/locale';
import {gs} from '../../../ui/globalStyles';

interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export const CurrencyPickerSheet: React.FC<SheetProps<'currency-picker-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {height: screenHeight} = useWindowDimensions();
  const initialCurrency = props.payload?.selectedCurrency;
  const [searchText, setSearchText] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<Currency | null>(initialCurrency || null);

  // O6: as in onboarding, the device's currency first, then A–Z by name.
  // A form names its own first ones: the user's currency and those they have paid in.
  const first = props.payload?.first;
  const ordered = useMemo(
    () => currenciesFirst(orderCurrencies(currencies, getDeviceCurrencyCode()), first ?? []),
    [first],
  );
  const filteredCurrencies = useMemo(() => filterCurrencies(ordered, searchText), [ordered, searchText]);

  const closeOnPick = props.payload?.closeOnPick === true;
  const handleCurrencySelect = useCallback(
    (currency: Currency) => {
      setSelectedCurrency(currency);
      // Same as onboarding (S6, v2.7.1): picking ends the search and reveals Update.
      Keyboard.dismiss();
      if (closeOnPick) {
        props.payload?.onSelect?.(currency);
        void SheetManager.hide(props.sheetId);
      }
    },
    [closeOnPick, props],
  );

  const handleConfirm = useCallback(() => {
    if (selectedCurrency) {
      props.payload?.onSelect?.(selectedCurrency);
    }
    void SheetManager.hide(props.sheetId);
  }, [props, selectedCurrency]);

  const handleClose = useCallback(() => {
    setSearchText('');
  }, []);

  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{
        title: props.payload?.title ?? t('sheets.selectCurrency'),
        showCloseButton: true,
        onClosePress: () => {
          void SheetManager.hide(props.sheetId);
        },
      }}
      onClose={handleClose}
      gestureEnabled>
      <View style={[gs.px15, gs.pb10]}>
        {/* X9: the app's field, with the search glyph in front. */}
        <View style={[gs.mt5, gs.mb15]}>
          <CustomInput
            colors={colors}
            input={searchText}
            setInput={setSearchText}
            placeholder={t('sheets.searchCurrency')}
            leading="search"
          />
        </View>

        <CurrencySymbolPicker
          filteredCurrencies={filteredCurrencies}
          selectedCurrency={selectedCurrency}
          handleCurrencySelect={handleCurrencySelect}
          query={searchText}
          scrollEnabled
          renderScrollComponent={SheetScrollView}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={[gs.my10, {height: screenHeight * 0.42}]}
        />

        {closeOnPick ? null : (
          <PrimaryButton
            onPress={handleConfirm}
            colors={colors}
            buttonTitle={t('common.save')}
            disabled={!selectedCurrency}
          />
        )}
      </View>
    </CustomBottomSheet>
  );
});
