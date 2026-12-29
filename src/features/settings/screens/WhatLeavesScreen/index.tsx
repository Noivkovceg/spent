import React from 'react';
import {ScrollView, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {Row} from '../../../../ui/molecules/Row';
import {SectionHeader} from '../../../../ui/molecules/SectionHeader';
import type {IconName} from '../../../../ui/atoms/IconRegistry';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {usePreference} from '../../../../ui/hooks/usePreference';
import {appLockPreference} from '../../../../platform/appLockPreference';
import {useUpdates} from '../../../../ui/hooks/useUpdates';
import {goBack} from '../../../../platform/navigationUtils';
import {gs} from '../../../../ui/globalStyles';
import type {ParseKeys} from 'i18next';
import {storeInBuild} from '../../../../pro/storeInBuild';

/** What exists anyway, outside zero's reach: what a person can act on. */
const OUTSIDE: ReadonlyArray<{icon: IconName; text: ParseKeys}> = [
  // E-15: where Pro can be bought, the store also knows whether it was (owner 2026-12-14).
  {icon: 'shopping-bag', text: storeInBuild ? 'settings.whatLeavesRowStorePro' : 'settings.whatLeavesRowStore'},
  {icon: 'share-2', text: 'settings.whatLeavesRowExports'},
  {icon: 'hard-drive', text: 'settings.whatLeavesRowBackup'},
];

/**
 * What leaves this device (design audit 2026-12, P5-B1): the answer first,
 * "Nothing", then the four things outside zero's reach as rows of a few
 * words. It was a dialog of 108 words with a centred message.
 */
export const WhatLeavesScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const locked = usePreference(appLockPreference);
  const {here} = useUpdates();
  const outside: typeof OUTSIDE = [
    // The one thing the app itself asks the internet, and only when it is told to.
    ...(here === 'none' ? [] : [{icon: 'refresh-cw', text: 'settings.whatLeavesRowUpdates'} as const]),
    ...OUTSIDE,
    {icon: 'eye-off', text: locked ? 'settings.whatLeavesRowAccessLocked' : 'settings.whatLeavesRowAccess'},
  ];
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('settings.whatLeavesDevice')} onBack={() => goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        <View accessible style={gs.mb10}>
          <PrimaryText token="screenTitle" weight="semibold">
            {t('settings.whatLeavesAnswer')}
          </PrimaryText>
          <PrimaryText token="meta" color={colors.secondaryText} style={gs.mt4}>
            {t('settings.whatLeavesAnswerLine')}
          </PrimaryText>
        </View>
        <SectionHeader title={t('settings.whatLeavesOutside')} />
        <View style={[gs.roundedCard, gs.overflowHidden, {backgroundColor: colors.containerColor}]}>
          {outside.map(item => (
            <Row key={item.text} icon={item.icon} title={t(item.text)} />
          ))}
        </View>
      </ScrollView>
    </PrimaryView>
  );
};
