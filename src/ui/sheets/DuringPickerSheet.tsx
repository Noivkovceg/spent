import React from 'react';
import {useTranslation} from 'react-i18next';
import {ScrollView, SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {CustomBottomSheet} from '../molecules/CustomBottomSheet';
import {ListSection} from '../molecules/ListSection';
import {RadioRow} from '../molecules/RadioRow';
import {formatDisplayDate} from '../../platform/dateFormat';
import {gs} from '../globalStyles';

/** What an expense was paid during: the day's stretches of time, the last first, or nothing. */
export const DuringPickerSheet: React.FC<SheetProps<'during-picker-sheet'>> = React.memo(props => {
  const {t} = useTranslation();
  const {entries = [], selectedId = null, onSelect} = props.payload ?? {};
  const close = () => {
    void SheetManager.hide(props.sheetId);
  };
  const choose = (id: string | null) => {
    onSelect?.(id);
    close();
  };
  const clock = (ms: number): string => formatDisplayDate(new Date(ms), 'time');
  return (
    <CustomBottomSheet
      sheetId={props.sheetId}
      header={{title: t('time.duringTitle'), showCloseButton: true, onClosePress: close}}
      gestureEnabled>
      <ScrollView testID="during-picker-scroll" contentContainerStyle={[gs.px16, gs.pb10, gs.pt5]}>
        <ListSection>
          <RadioRow
            title={t('time.duringNothing')}
            selected={selectedId === null}
            onSelect={() => choose(null)}
            testID="during-none"
          />
          {[...entries].reverse().map(entry => (
            <RadioRow
              key={entry.id}
              title={entry.title || t('time.noName')}
              subtitle={t('time.fromTo', {
                from: clock(entry.startAt),
                to: entry.endAt === null ? t('time.now') : clock(entry.endAt),
              })}
              selected={entry.id === selectedId}
              onSelect={() => choose(entry.id)}
              testID={`during-${entry.id}`}
            />
          ))}
        </ListSection>
      </ScrollView>
    </CustomBottomSheet>
  );
});
