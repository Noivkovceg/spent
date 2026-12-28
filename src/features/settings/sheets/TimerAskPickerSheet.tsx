import {View} from 'react-native';
import React from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager, SheetProps} from 'react-native-actions-sheet';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {gs} from '../../../ui/globalStyles';
import {RadioRow} from '../../../ui/molecules/RadioRow';

/** Hours; 0 for never. */
const OPTIONS = [1, 2, 3, 4, 6, 9, 0] as const;

/** After how long a running timer is asked about. A tap applies it and closes the sheet. */
export const TimerAskPickerSheet: React.FC<SheetProps<'timer-ask-picker-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const close = () => {
    void SheetManager.hide(props.sheetId);
  };

  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{title: t('settings.timerAsk'), showCloseButton: true, onClosePress: close}}
      gestureEnabled>
      <View style={[gs.pb10, gs.pt5]} accessibilityRole="radiogroup">
        {OPTIONS.map(hours => (
          <RadioRow
            key={hours}
            title={hours === 0 ? t('settings.timerAskNever') : t('settings.timerAskAfter', {count: hours})}
            selected={props.payload?.current === hours}
            onSelect={() => {
              props.payload?.onSelect?.(hours);
              close();
            }}
          />
        ))}
      </View>
    </CustomBottomSheet>
  );
});
