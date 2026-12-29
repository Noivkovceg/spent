import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {GrowBar} from '../../../../ui/atoms/GrowBar';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {ToggleRow} from '../../../../ui/molecules/ToggleRow';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {goBack} from '../../../../platform/navigationUtils';
import {useUpdatePage} from '../../hooks/useUpdatePage';

type Page = ReturnType<typeof useUpdatePage>;

/** What is so now, in one line and a few words under it. */
const useSaid = ({state, own, replaces}: Page): {title: string; body: string} => {
  const {t} = useTranslation();
  switch (state.phase) {
    case 'asking':
      return {title: t('updates.asking'), body: t('updates.own', {version: own})};
    case 'newest':
      return {title: t('updates.newest'), body: t('updates.own', {version: own})};
    case 'found':
      return {
        title: t('updates.found', {version: state.version}),
        body: replaces ? t('updates.foundBody') : t('updates.foundByHand'),
      };
    case 'loading':
      return {
        title: t('updates.loading', {version: state.version}),
        body: t('updates.percent', {percent: Math.floor(state.share * 100)}),
      };
    case 'ready':
      return {title: t('updates.ready', {version: state.version}), body: t('updates.readyBody')};
    case 'trouble':
      return {
        title: t('updates.trouble'),
        body: t(state.why === 'offline' && state.version !== null ? 'updates.why.broken' : `updates.why.${state.why}`),
      };
    default:
      return {title: t('updates.own', {version: own}), body: t('updates.ask')};
  }
};

/** What can be done now: one thing, and the version's page beside it. */
const Answers: React.FC<{page: Page}> = ({page}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {state, replaces, ask, download, stop, install, openPage} = page;
  const news = (
    <PrimaryButton
      variant="ghost"
      colors={colors}
      icon="external-link"
      buttonTitle={t('updates.news')}
      onPress={openPage}
    />
  );
  if (state.phase === 'loading') {
    return <PrimaryButton variant="secondary" colors={colors} buttonTitle={t('updates.stop')} onPress={stop} />;
  }
  if (state.phase === 'ready') {
    return <PrimaryButton colors={colors} icon="download" buttonTitle={t('updates.install')} onPress={install} />;
  }
  if (state.phase === 'found' && !replaces) {
    return (
      <PrimaryButton colors={colors} icon="external-link" buttonTitle={t('updates.openPage')} onPress={openPage} />
    );
  }
  if (state.phase === 'found') {
    return (
      <>
        <PrimaryButton colors={colors} icon="download" buttonTitle={t('updates.download')} onPress={download} />
        {news}
      </>
    );
  }
  if (state.phase === 'trouble') {
    return (
      <>
        <PrimaryButton
          colors={colors}
          icon="refresh-cw"
          buttonTitle={t('updates.again')}
          onPress={state.version === null ? ask : download}
        />
        {news}
      </>
    );
  }
  return (
    <PrimaryButton
      colors={colors}
      icon="refresh-cw"
      loading={state.phase === 'asking'}
      buttonTitle={t('updates.check')}
      onPress={ask}
    />
  );
};

/** Settings → Updates (Spent, 3.2): whether GitHub has a newer Spent, and the way to it. */
export const UpdatesScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const page = useUpdatePage();
  const {title, body} = useSaid(page);
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('updates.title')} onBack={() => goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={gs.pb80}>
        <View style={[styles.card, {backgroundColor: colors.containerColor}]}>
          <View accessible accessibilityLiveRegion="polite">
            <PrimaryText token="screenTitle" weight="semibold">
              {title}
            </PrimaryText>
            <PrimaryText token="body" color={colors.secondaryText} style={gs.mt4}>
              {body}
            </PrimaryText>
          </View>
          {page.state.phase === 'loading' ? (
            <View style={[styles.track, {backgroundColor: colors.controlFill}]}>
              <GrowBar testID="update-share" share={page.state.share} direction="along" color={colors.accent} />
            </View>
          ) : null}
          <View style={styles.answers}>
            <Answers page={page} />
          </View>
        </View>
        <View style={[styles.setting, gs.overflowHidden, {backgroundColor: colors.containerColor}]}>
          <ToggleRow
            icon="refresh-cw"
            title={t('updates.auto')}
            subtitle={t('updates.autoHint')}
            value={page.auto}
            onValueChange={page.setAuto}
          />
        </View>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.promise}>
          {t('updates.promise')}
        </PrimaryText>
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: RADIUS.card, padding: SPACE.lg},
  track: {height: 8, borderRadius: 4, overflow: 'hidden', marginTop: SPACE.lg},
  answers: {marginTop: SPACE.lg, gap: SPACE.sm},
  setting: {borderRadius: RADIUS.card, marginTop: SPACE.lg},
  promise: {marginTop: SPACE.lg, marginHorizontal: SPACE.xs},
});
