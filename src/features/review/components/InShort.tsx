import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {lastDayOf} from '../../../domain/period';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {RowTile} from '../../../ui/molecules/Row';
import {ListSection} from '../../../ui/molecules/ListSection';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {SPACE, gs} from '../../../ui/globalStyles';
import type {InShortPart} from '../../../ui/inShort';
import {FINDING_ICONS, findingText} from '../findingText';
import {useInShort} from '../hooks/useInShort';
import {useSay} from '../hooks/useSay';
import {findingOpener} from '../openFinding';

/** What a page of Stats comes to, in up to three sentences: what grew, what shrank, what stands out. A tap shows why. */
export const InShort: React.FC<InShortPart> = props => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const say = useSay();
  const categoryOf = useTimeCategories();
  const {findings, month, length, back} = useInShort(props);
  if (findings.length === 0) {
    return null;
  }
  return (
    <View testID="in-short">
      <SectionHeader title={t('moneyReport.inShort')} />
      <ListSection>
        {findings.map(finding => {
          const {title, body} = findingText(finding, say);
          const category = 'categoryId' in finding ? categoryOf(finding.categoryId) : undefined;
          const open = findingOpener(finding, {yearMonth: props.yearMonth, length, back});
          return (
            <Pressable
              key={`${finding.kind} ${title}`}
              accessible
              accessibilityRole={open ? 'button' : undefined}
              accessibilityLabel={[title, body[0]].join('. ')}
              disabled={!open}
              onPress={open}
              style={({pressed}) => [styles.row, pressed && styles.pressed]}>
              <RowTile
                icon={category ? undefined : FINDING_ICONS[finding.kind]}
                dynamicIcon={category?.icon}
                tint={category?.color ?? colors.accent}
              />
              <View style={gs.flex1}>
                <PrimaryText token="body" weight="semibold">
                  {title}
                </PrimaryText>
                <PrimaryText token="meta" color={colors.secondaryText}>
                  {body[0]}
                </PrimaryText>
              </View>
              {open ? <Icon name="chevron-right" size={18} color={colors.secondaryText} /> : null}
            </Pressable>
          );
        })}
      </ListSection>
      <PrimaryText token="meta" color={colors.secondaryText} style={styles.note}>
        {t('moneyReport.inShortNote', {
          from: formatDisplayDate(month.start, 'dayMonth'),
          to: formatDisplayDate(lastDayOf(month), 'dayMonth'),
        })}
      </PrimaryText>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: SPACE.md, padding: SPACE.lg},
  note: {marginTop: SPACE.sm, marginHorizontal: SPACE.xs},
  pressed: {opacity: 0.7},
});
