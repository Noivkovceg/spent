import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {HomeScreen} from '../features/spending/screens/HomeScreen';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabScreenProps,
} from '@react-navigation/bottom-tabs';
import type {HomeStackParamList, TabParamList} from './types';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useReducedMotion} from 'react-native-reanimated';
import {ReportsScreen} from '../features/reports/screens/ReportsScreen';
import {DebtsScreen} from '../features/money/screens/DebtsScreen';
import {CategoryScreen} from '../features/categories/screens/CategoryScreen';
import {SettingsScreen} from '../features/settings/screens/SettingsScreen';
import {DiagnosticsScreen} from '../features/settings/screens/DiagnosticsScreen';
import {WhatLeavesScreen} from '../features/settings/screens/WhatLeavesScreen';
import {LicencesScreen} from '../features/settings/screens/LicencesScreen';
import {ColorsScreen} from '../features/settings/screens/ColorsScreen';
import {UpdatesScreen} from '../features/settings/screens/UpdatesScreen';
import {WhatsNewScreen} from '../features/pro/screens/WhatsNewScreen';
import {whatsNewSeenPreference} from '../platform/proNotices';
import {setProScreenOpen} from '../pro/proGate';
import {useAppliedPro, useProFeature} from '../ui/hooks/useProFeature';
import {ProAnnouncements} from './ProAnnouncements';
import {isProRoute} from './proLinks';
import {PRO_SCREENS, PRO_TRENDS_BODY} from './ProStack';
import {
  CalendarTab,
  HabitsTab,
  MoneyDetail,
  MoneyInShort,
  MoneyReview,
  PLAN_SCREENS,
  PhoneBody,
  TimeBody,
  TodayTab,
} from './PlanStack';
import {hasScreenTime} from '../data/screenTime';
import {AddIncomeScreen, AddTransactionsScreen} from './AddEntryScreen';
import {QuickAddScreen} from '../features/widgets/screens/QuickAddScreen';
import {UpdateTransactionScreen} from '../features/spending/screens/UpdateTransactionScreen';
import {RefundScreen} from '../features/spending/screens/RefundScreen';
import {UpdateIncomeScreen} from '../features/money/screens/UpdateIncomeScreen';
import {AddCategoryScreen} from '../features/categories/screens/AddCategoryScreen';
import {UpdateCategoryScreen} from '../features/categories/screens/UpdateCategoryScreen';
import {AddDebtorScreen} from '../features/money/screens/AddDebtorScreen';
import {IndividualDebtsScreen} from '../features/money/screens/IndividualDebtsScreen';
import {AddDebtsScreen} from '../features/money/screens/AddDebtsScreen';
import {UpdateDebtScreen} from '../features/money/screens/UpdateDebtScreen';
import {EverydayTransactionScreen} from '../features/spending/screens/EverydayTransactionScreen';
import {CategoryTransactionScreen} from '../features/spending/screens/CategoryTransactionScreen';
import {UpdateDebtorScreen} from '../features/money/screens/UpdateDebtorScreen';
import {SettleScreen} from '../features/money/screens/SettleScreen';
import {TimeDetailScreen} from '../features/time/screens/TimeDetailScreen';
import {SearchScreen} from '../features/search/screens/SearchScreen';
import {TimeEntryScreen} from '../features/time/screens/TimeEntryScreen';
import {TaskScreen} from '../features/time/screens/TaskScreen';
import {RunningStrip} from '../features/time/components/RunningStrip';
import {RunningTimersContext, useFollowRunningTimers, useRunningTimers} from '../ui/hooks/useRunningTimers';
import {BottomBarContext} from '../ui/context/BottomBarContext';
import {BarPlace} from './BarPlace';
import {TabBar} from './TabBar';
import {STRIP_SPACE, stripBottom, tabBarSpace} from './tabBarLayout';

const screenOptions = {
  headerShown: false,
};

/** The quick-add sheet sits over the app and animates itself (useSheetMotion). */
const quickAddOptions = {
  presentation: 'transparentModal',
  animation: 'none',
  contentStyle: {backgroundColor: 'transparent'},
} as const;

const Stack = createNativeStackNavigator<HomeStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

/** Reports, with Trends as its second body for Pro (RP7); a free user's Reports never holds it (L8). */
const ReportsTab = ({route}: BottomTabScreenProps<TabParamList, 'ReportsScreen'>) => {
  const trends = useProFeature('trends');
  return (
    <ReportsScreen
      trendsBody={trends ? PRO_TRENDS_BODY : undefined}
      timeBody={TimeBody}
      phoneBody={hasScreenTime() ? PhoneBody : undefined}
      review={MoneyReview}
      inShort={MoneyInShort}
      params={route.params}
    />
  );
};

/** The tab the timer lives on: it needs no strip to say one is running. */
const TIMER_TAB: keyof TabParamList = 'TodayScreen';

/** The running timers over the bar of every other tab. */
const StripOverBar: React.FC<{onOpen: () => void}> = ({onOpen}) => {
  const insets = useSafeAreaInsets();
  const [first, ...others] = useRunningTimers();
  if (!first) {
    return null;
  }
  return (
    <BarPlace bottom={stripBottom(insets.bottom)}>
      <RunningStrip running={[first, ...others]} onOpen={onOpen} />
    </BarPlace>
  );
};

const renderTabBar = ({state, navigation}: BottomTabBarProps) => (
  <>
    {state.routes[state.index]?.name === TIMER_TAB ? null : (
      <StripOverBar onOpen={() => navigation.navigate(TIMER_TAB)} />
    )}
    <TabBar state={state} navigation={navigation} />
  </>
);

/** The tab bar floats over the page: each tab is told how much of its end the bar, and the strip on it, cover. */
const TabPage: React.FC<{route: {name: keyof TabParamList}; children: React.ReactElement}> = ({route, children}) => {
  const insets = useSafeAreaInsets();
  const strip = useRunningTimers().length > 0 && route.name !== TIMER_TAB;
  return (
    <BottomBarContext.Provider value={tabBarSpace(insets.bottom) + (strip ? STRIP_SPACE : 0)}>
      {children}
    </BottomBarContext.Provider>
  );
};

const tabPage = ({route, children}: React.ComponentProps<typeof TabPage>) => (
  <TabPage route={route}>{children}</TabPage>
);

const TabStack = () => {
  const running = useFollowRunningTimers();
  const still = useReducedMotion();

  return (
    <RunningTimersContext.Provider value={running}>
      <Tab.Navigator
        tabBar={renderTabBar}
        screenLayout={tabPage}
        screenOptions={{
          headerShown: false,
          // The page comes in from the side its tab is on.
          animation: still ? 'none' : 'shift',
          // A tab out of sight keeps its state but does not render (react-native-screens):
          // a month change or refetch on Money re-rendered Stats too, heatmap and donut
          // included (audit 2026-11-08 §8.3). It catches up when shown.
          freezeOnBlur: true,
        }}>
        <Tab.Screen name="TodayScreen" component={TodayTab} />
        <Tab.Screen name="CalendarScreen" component={CalendarTab} />
        <Tab.Screen name="ReportsScreen" component={ReportsTab} />
        <Tab.Screen name="HabitsScreen" component={HabitsTab} />
        <Tab.Screen name="HomeScreen" component={HomeScreen} />
      </Tab.Navigator>
    </RunningTimersContext.Provider>
  );
};

/**
 * Tells the gate whether a Pro screen is open: a downgrade waits until none is. Anywhere in the
 * stack, not only on top: a Pro form with a picker or a widget link opened over it is still open,
 * and removing it underneath would throw away what was typed.
 */
const proScreenListeners = {
  state: (event: {data: {state: {routes: Array<{name: string}>}}}) => {
    setProScreenOpen(event.data.state.routes.some(route => isProRoute(route.name)));
  },
};

/**
 * "What's new in 3.0" counts as seen when it leaves the stack: Done, "See zero Pro", Back or the
 * swipe, each a removal of the route, which `beforeRemove` hears. Not when it is opened (E-16): a
 * first start killed before the screen was read lost it for good. A kill runs no JavaScript, so it
 * records nothing and the next start shows it again; a crash on the screen can repeat it, never lose it.
 */
const whatsNewListeners = {
  beforeRemove: () => whatsNewSeenPreference.set(true),
};

export const HomeStack = () => {
  // L8: Pro screens are in the navigator only while Pro is applied. Without it they do not exist.
  const pro = useAppliedPro();
  return (
    <>
      <ProAnnouncements />
      <Stack.Navigator screenOptions={screenOptions} screenListeners={proScreenListeners}>
        <Stack.Screen name="TabStack" component={TabStack} />
        <Stack.Screen name="SettingsScreen" component={SettingsScreen} />
        <Stack.Screen name="DebtsScreen" component={DebtsScreen} />
        <Stack.Screen name="CategoryScreen" component={CategoryScreen} />
        <Stack.Screen name="TimeEntryScreen" component={TimeEntryScreen} />
        <Stack.Screen name="TaskScreen" component={TaskScreen} />
        <Stack.Screen name="TimeDetailScreen" component={TimeDetailScreen} />
        <Stack.Screen name="MoneyDetailScreen" component={MoneyDetail} />
        <Stack.Screen name="SearchScreen" component={SearchScreen} />
        {PLAN_SCREENS.map(({name, component}) => (
          <Stack.Screen key={name} name={name} component={component} />
        ))}
        <Stack.Screen name="AddTransactionsScreen" component={AddTransactionsScreen} />
        <Stack.Screen name="QuickAddScreen" component={QuickAddScreen} options={quickAddOptions} />
        <Stack.Screen name="UpdateTransactionScreen" component={UpdateTransactionScreen} />
        <Stack.Screen name="RefundScreen" component={RefundScreen} />
        <Stack.Screen name="AddIncomeScreen" component={AddIncomeScreen} />
        <Stack.Screen name="UpdateIncomeScreen" component={UpdateIncomeScreen} />
        <Stack.Screen name="AddCategoryScreen" component={AddCategoryScreen} />
        <Stack.Screen name="UpdateCategoryScreen" component={UpdateCategoryScreen} />
        <Stack.Screen name="EverydayTransactionScreen" component={EverydayTransactionScreen} />
        <Stack.Screen name="CategoryTransactionScreen" component={CategoryTransactionScreen} />
        <Stack.Screen name="AddDebtorScreen" component={AddDebtorScreen} />
        <Stack.Screen name="IndividualDebtsScreen" component={IndividualDebtsScreen} />
        <Stack.Screen name="AddDebtsScreen" component={AddDebtsScreen} />
        <Stack.Screen name="UpdateDebtScreen" component={UpdateDebtScreen} />
        <Stack.Screen name="UpdateDebtorScreen" component={UpdateDebtorScreen} />
        <Stack.Screen name="SettleScreen" component={SettleScreen} />
        <Stack.Screen name="DiagnosticsScreen" component={DiagnosticsScreen} />
        <Stack.Screen name="WhatLeavesScreen" component={WhatLeavesScreen} />
        <Stack.Screen name="LicencesScreen" component={LicencesScreen} />
        <Stack.Screen name="UpdatesScreen" component={UpdatesScreen} />
        <Stack.Screen name="ColorsScreen" component={ColorsScreen} />
        <Stack.Screen name="WhatsNewScreen" component={WhatsNewScreen} listeners={whatsNewListeners} />
        {pro
          ? PRO_SCREENS.map(({name, component}) => (
              // A Pro route's name and params are declared by the phase that adds it (plan P8 onward).
              <Stack.Screen key={name} name={name as keyof HomeStackParamList} component={component} />
            ))
          : null}
      </Stack.Navigator>
    </>
  );
};
