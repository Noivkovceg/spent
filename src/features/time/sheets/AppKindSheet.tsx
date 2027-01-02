import React from 'react';
import {useTranslation} from 'react-i18next';
import {View} from 'react-native';
import {SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {APP_KINDS} from '../../../domain/appKinds';
import {gs} from '../../../ui/globalStyles';
import {CustomBottomSheet} from '../../../ui/molecules/CustomBottomSheet';
import {RadioRow} from '../../../ui/molecules/RadioRow';
import {APP_KIND_LOOKS} from '../appKindLooks';

/** In the order of domain/appKinds, with "Not sorted" after the kinds that say something. */
const [NOT_SORTED, ...KINDS] = APP_KINDS;
const CHOICES = [...KINDS, NOT_SORTED];

/** What an app is for. A tap applies it and closes the sheet. */
export const AppKindSheet: React.FC<SheetProps<'app-kind-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const close = () => {
    void SheetManager.hide(props.sheetId);
  };
  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{title: t('screenTime.kindOf', {app: props.payload?.name}), showCloseButton: true, onClosePress: close}}
      gestureEnabled>
      <View style={[gs.pb10, gs.pt5]} accessibilityRole="radiogroup">
        {CHOICES.map(kind => (
          <RadioRow
            key={kind}
            icon={APP_KIND_LOOKS[kind].icon}
            title={t(`screenTime.kind.${kind}`)}
            selected={props.payload?.current === kind}
            onSelect={() => {
              props.payload?.onSelect?.(kind);
              close();
            }}
          />
        ))}
      </View>
    </CustomBottomSheet>
  );
});
