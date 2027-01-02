import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {GO_ON_CHOICES} from '../../../platform/timerPreferences';
import {gs} from '../../../ui/globalStyles';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {RadioRow} from '../../../ui/molecules/RadioRow';

/** Whether the time since a stop counts when something is continued. A tap applies it and closes the sheet. */
export const TimerGoOnPickerSheet: React.FC<SheetProps<'timer-go-on-picker-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const close = () => {
    void SheetManager.hide(props.sheetId);
  };

  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{title: t('settings.timerGoOn'), showCloseButton: true, onClosePress: close}}
      gestureEnabled>
      <View style={[gs.pb10, gs.pt5]} accessibilityRole="radiogroup">
        {GO_ON_CHOICES.map(choice => (
          <RadioRow
            key={choice}
            title={t(`settings.timerGoOn_${choice}`)}
            subtitle={t(`settings.timerGoOnMore_${choice}`)}
            selected={props.payload?.current === choice}
            onSelect={() => {
              props.payload?.onSelect?.(choice);
              close();
            }}
          />
        ))}
      </View>
    </CustomBottomSheet>
  );
});
