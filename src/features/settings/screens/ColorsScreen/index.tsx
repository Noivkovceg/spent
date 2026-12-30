import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {CustomInput} from '../../../../ui/atoms/CustomInput';
import {PrimaryButton} from '../../../../ui/atoms/PrimaryButton';
import {PrimaryText} from '../../../../ui/atoms/PrimaryText';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';
import {COLOR_SLOTS} from '../../../../ui/ownColors';
import {MIN_TOUCH, RADIUS, SPACE, gs} from '../../../../ui/globalStyles';
import {goBack} from '../../../../platform/navigationUtils';
import {SLOT_TOKENS} from '../../colorRange';
import {ColorField} from '../../components/ColorField';
import {ColorPreview} from '../../components/ColorPreview';
import {ReadyAccents} from '../../components/ReadyAccents';
import {useColorPage} from '../../hooks/useColorPage';

/** A colour's code, to type or to copy from elsewhere. */
const CodeField: React.FC<{hex: string; onType: (typed: string) => boolean}> = ({hex, onType}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const done = () => {
    if (typed === null) {
      return;
    }
    const taken = onType(typed);
    setWrong(!taken);
    if (taken) {
      setTyped(null);
    }
  };
  return (
    <CustomInput
      label={t('colors.code')}
      input={typed ?? hex}
      setInput={value => {
        setWrong(false);
        setTyped(value);
      }}
      colors={colors}
      autoCapitalize="characters"
      maxLength={7}
      onBlur={done}
      onSubmitEditing={done}
      externalError={wrong ? t('colors.noCode') : undefined}
    />
  );
};

/** Settings → Colours (Spent 3.3): any colour for the accent, the big card, the background, cards, buttons and words. */
export const ColorsScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const page = useColorPage();
  const {slot, preview} = page;
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('colors.title')} onBack={() => goBack()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[gs.pb80, styles.page]}>
        <ColorPreview colors={preview} />
        <View style={styles.slots} accessibilityRole="radiogroup">
          {COLOR_SLOTS.map(each => {
            const chosen = each === slot;
            return (
              <Pressable
                key={each}
                onPress={() => page.choose(each)}
                accessibilityRole="radio"
                accessibilityState={{checked: chosen}}
                accessibilityLabel={t(`colors.slots.${each}`)}
                testID={`color-slot-${each}`}
                style={[
                  styles.slot,
                  {
                    backgroundColor: colors.containerColor,
                    borderColor: chosen ? colors.accent : colors.containerColor,
                  },
                ]}>
                <View
                  style={[
                    styles.swatch,
                    {backgroundColor: preview[SLOT_TOKENS[each]], borderColor: colors.inputBorder},
                  ]}
                />
                <PrimaryText
                  token="meta"
                  weight={chosen ? 'semibold' : 'medium'}
                  color={chosen ? colors.primaryText : colors.secondaryText}
                  style={styles.slotName}>
                  {t(`colors.slots.${each}`)}
                </PrimaryText>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.card, {backgroundColor: colors.containerColor}]}>
          <PrimaryText token="meta" color={colors.secondaryText}>
            {t(`colors.about.${slot}`)}
          </PrimaryText>
          {slot === 'accent' ? <ReadyAccents theme={page.theme} chosen={page.ready} onPick={page.pickReady} /> : null}
          <ColorField hsv={page.hsv} range={page.range} onDrag={page.drag} onDrop={page.drop} />
          <CodeField key={slot} hex={page.hex} onType={page.type} />
          {page.nudged === null ? null : (
            <PrimaryText token="meta" color={colors.secondaryText}>
              {t(`colors.${page.nudged}`)}
            </PrimaryText>
          )}
          {page.isOwn ? (
            <PrimaryButton
              variant="secondary"
              colors={colors}
              buttonTitle={t(`colors.back.${slot}`)}
              onPress={page.giveBack}
            />
          ) : null}
        </View>
        <PrimaryText token="meta" color={colors.secondaryText} style={styles.note}>
          {t(slot === 'accent' ? 'colors.bothThemes' : page.theme === 'dark' ? 'colors.darkOnly' : 'colors.lightOnly')}
        </PrimaryText>
        {page.undo ? (
          <PrimaryButton
            variant="ghost"
            colors={colors}
            icon="rotate-ccw"
            buttonTitle={t('colors.undo')}
            onPress={page.undo}
          />
        ) : page.anyOwn ? (
          <PrimaryButton variant="ghost" colors={colors} buttonTitle={t('colors.allBack')} onPress={page.giveAllBack} />
        ) : null}
      </ScrollView>
    </PrimaryView>
  );
};

const styles = StyleSheet.create({
  page: {gap: SPACE.lg},
  slots: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm},
  slot: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE.xs,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    borderWidth: 2,
  },
  slotName: {textAlign: 'center'},
  swatch: {width: 24, height: 24, borderRadius: RADIUS.full, borderWidth: 1},
  card: {borderRadius: RADIUS.card, padding: SPACE.lg, gap: SPACE.md},
  note: {marginHorizontal: SPACE.xs},
});
