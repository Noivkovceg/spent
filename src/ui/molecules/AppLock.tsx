import React, {useEffect, useState} from 'react';
import {BackHandler, Modal, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../atoms/Icons';
import {PrimaryButton} from '../atoms/PrimaryButton';
import {PrimaryText} from '../atoms/PrimaryText';
import {PrimaryView} from '../atoms/PrimaryView';
import {LockedContext} from '../context/LockedContext';
import {useAppLock} from '../hooks/useAppLock';
import {useThemeColors} from '../hooks/useThemeColors';
import {SPACE, gs} from '../globalStyles';

const leaveApp = (): void => BackHandler.exitApp();

/** What stands in the app's place while it is locked: its name and the way in, nothing else. */
const LockedPage: React.FC<{onUnlock: () => void}> = ({onUnlock}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <View style={[gs.flex1, gs.center]}>
        <View style={[styles.tile, {backgroundColor: colors.controlFill}]}>
          <Icon name="lock" size={28} color={colors.accent} />
        </View>
        <PrimaryText token="screenTitle" accessibilityRole="header">
          {t('appLock.appName')}
        </PrimaryText>
        <PrimaryText token="body" color={colors.secondaryText} style={styles.state}>
          {t('appLock.locked')}
        </PrimaryText>
      </View>
      <View style={styles.foot}>
        <PrimaryButton size="lg" colors={colors} buttonTitle={t('appLock.unlock')} onPress={onUnlock} />
      </View>
    </PrimaryView>
  );
};

/**
 * The app behind its lock (data/appLock). Begun locked, the app is not drawn at all until it is opened.
 * Locked again later, it stays as it was, a half-written form included, under the cover. That cover is
 * drawn twice then: in the app's own window, and as a Modal, which is a window above every sheet and
 * dialog that was open. The first alone would leave those in sight; the second alone can be closed by
 * the system when the quick-add sheet ends (React Native drops the Modals of every window then).
 */
export const AppLock: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {cover, unlock} = useAppLock();
  const colors = useThemeColors();
  const [opened, setOpened] = useState(cover === 'open');
  if (cover === 'open' && !opened) {
    setOpened(true);
  }
  const locked = cover === 'locked';

  useEffect(() => {
    if (!locked) {
      return undefined;
    }
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveApp();
      return true;
    });
    return () => back.remove();
  }, [locked]);

  const page = locked ? <LockedPage onUnlock={unlock} /> : null;
  return (
    <LockedContext.Provider value={locked}>
      {opened ? (
        <View
          collapsable={false}
          style={gs.flex1}
          accessibilityElementsHidden={locked}
          importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
          {children}
        </View>
      ) : null}
      {cover === 'open' ? null : (
        <View testID="lock-cover" style={[StyleSheet.absoluteFill, {backgroundColor: colors.primaryBackground}]}>
          {page}
        </View>
      )}
      {opened && locked ? (
        <Modal visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={leaveApp}>
          {page}
        </Modal>
      ) : null}
    </LockedContext.Provider>
  );
};

const styles = StyleSheet.create({
  tile: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.lg,
  },
  state: {marginTop: SPACE.xs},
  foot: {paddingBottom: SPACE.lg},
});
