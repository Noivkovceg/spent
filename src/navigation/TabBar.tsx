import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import {Icon} from '../ui/atoms/Icons';
import type {IconName} from '../ui/atoms/IconRegistry';
import {Pop} from '../ui/atoms/Pop';
import {SlidingPill} from '../ui/atoms/SlidingPill';
import {PrimaryText} from '../ui/atoms/PrimaryText';
import {useTheme} from '../ui/context/ThemeContext';
import {RADIUS} from '../ui/globalStyles';
import type {TabParamList} from './types';
import {BarPlace} from './BarPlace';
import {TAB_BAR_HEIGHT, tabBarBottom} from './tabBarLayout';

/** What each tab shows, by route name: its icon and its word. */
const FACES = {
  TodayScreen: {icon: 'timer', label: 'tabs.today'},
  CalendarScreen: {icon: 'calendar-days', label: 'tabs.calendar'},
  ReportsScreen: {icon: 'bar-chart-3', label: 'tabs.stats'},
  HabitsScreen: {icon: 'list-checks', label: 'tabs.habits'},
  HomeScreen: {icon: 'wallet', label: 'tabs.money'},
} as const satisfies Record<keyof TabParamList, {icon: IconName; label: string}>;

// Labels sit in a fixed-height bar: one line, grown at most 1.5×, shrunk to fit if needed (M30).
const LABEL_TEXT = {numberOfLines: 1, maxFontSizeMultiplier: 1.5, adjustsFontSizeToFit: true} as const;

/** Round the tabs, inside the capsule. */
const PAD = 4;

type TabBarProps = Pick<BottomTabBarProps, 'state' | 'navigation'>;

/**
 * The floating tab bar (the design's phone menu): a capsule over the page, the open tab on a tint of
 * the accent. The page scrolls behind it; BottomBarContext tells the screens how much it covers.
 */
export const TabBar: React.FC<TabBarProps> = ({state, navigation}) => {
  const {t} = useTranslation();
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <BarPlace bottom={tabBarBottom(insets.bottom)}>
      <View
        accessibilityRole="tablist"
        testID="tab-bar"
        style={[
          styles.bar,
          {
            backgroundColor: colors.containerColor,
            borderColor: isDark ? colors.divider : colors.containerColor,
          },
        ]}>
        <SlidingPill
          at={state.index}
          places={state.routes.length}
          color={colors.accentSoft}
          radius={RADIUS.hero}
          inset={PAD}
        />
        {state.routes.map((route, index) => {
          // The navigator holds TabParamList's routes and no others.
          const face = FACES[route.name as keyof TabParamList];
          const label = t(face.label);
          const open = state.index === index;
          const ink = open ? colors.onAccentSoft : colors.secondaryText;
          const press = () => {
            const event = navigation.emit({type: 'tabPress', target: route.key, canPreventDefault: true});
            if (!open && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={press}
              onLongPress={() => navigation.emit({type: 'tabLongPress', target: route.key})}
              accessibilityRole="tab"
              accessibilityState={{selected: open}}
              accessibilityLabel={label}
              style={styles.tab}>
              <Pop when={open} from={0.78}>
                <Icon name={face.icon} size={23} color={ink} strokeWidth={open ? 2.25 : 2} />
              </Pop>
              <PrimaryText
                {...LABEL_TEXT}
                token="micro"
                weight={open ? 'semibold' : 'medium'}
                color={ink}
                style={styles.label}>
                {label}
              </PrimaryText>
            </Pressable>
          );
        })}
      </View>
    </BarPlace>
  );
};

const styles = StyleSheet.create({
  bar: {
    height: TAB_BAR_HEIGHT,
    padding: PAD,
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    elevation: 10,
  },
  tab: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: RADIUS.hero},
  label: {textAlign: 'center'},
});
