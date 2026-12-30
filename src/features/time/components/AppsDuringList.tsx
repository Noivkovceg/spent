import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import type {AppsDuring} from '../../../domain/appUse';
import {AppIcon} from '../../../ui/atoms/AppIcon';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SPACE} from '../../../ui/globalStyles';
import {useAppIcons} from '../../../ui/hooks/useAppIcons';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import {ListSection} from '../../../ui/molecules/ListSection';
import {ShareRow} from '../../../ui/molecules/ShareRow';
import {ShowAll} from '../../../ui/molecules/ShowAll';

interface AppsDuringListProps {
  during: readonly AppsDuring[];
  /** Opens an activity's own page; time nothing was timed has none. */
  onOpen: (activity: {key: string; title: string}) => void;
}

/** How many show before "Show all", and how many apps are named beside each. */
const FEW = 5;
const APPS = 3;

/** What was timed, and the apps that were open meanwhile: how much of each was spent on the phone, and in what. */
export const AppsDuringList: React.FC<AppsDuringListProps> = ({during, onOpen}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const categoryOf = useTimeCategories();
  const formatDuration = useFormatDuration();
  const [all, setAll] = useState(false);
  const shown = all ? during : during.slice(0, FEW);
  const wanted = useMemo(
    () => [...new Set(during.flatMap(({apps}) => apps.slice(0, APPS).map(({app}) => app)))],
    [during],
  );
  const icons = useAppIcons(wanted);
  return (
    <>
      <ListSection>
        {shown.map(({key, title, categoryId, ms, ofMs, apps}, index) => {
          const category = categoryOf(categoryId);
          const named = apps.slice(0, APPS).map(({app, name, ms: length}) => ({
            app,
            words: t('screenTime.appLength', {app: name, length: formatDuration(length)}),
          }));
          return (
            <ShareRow
              key={key ?? 'untimed'}
              index={index}
              icon={category?.icon || undefined}
              color={category?.color ?? colors.secondaryText}
              title={key === null ? t('screenTime.nothingTimed') : title || t('time.noName')}
              figure={formatDuration(ms)}
              note={t('screenTime.duringOf', {length: formatDuration(ofMs)})}
              share={ofMs > 0 ? ms / ofMs : 0}
              under={
                named.length > 0
                  ? {
                      spoken: named.map(({words}) => words).join(', '),
                      node: (
                        <View style={styles.apps}>
                          {named.map(({app, words}) => (
                            <View key={app} style={styles.app}>
                              <AppIcon icon={icons.get(app)} size={16} />
                              <PrimaryText token="meta" color={colors.secondaryText} style={styles.words}>
                                {words}
                              </PrimaryText>
                            </View>
                          ))}
                        </View>
                      ),
                    }
                  : undefined
              }
              onPress={key === null ? undefined : () => onOpen({key, title})}
            />
          );
        })}
      </ListSection>
      <ShowAll total={during.length} few={FEW} all={all} onToggle={() => setAll(one => !one)} />
    </>
  );
};

const styles = StyleSheet.create({
  apps: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.md, rowGap: 4, marginTop: 2},
  app: {flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1},
  words: {flexShrink: 1},
});
