/**
 * The floating tab bar (Spent, stage 1), under a real tab navigator: its tabs by their words, the
 * open one marked, and a tap that a screen may hold back. How its labels are drawn is in
 * HomeStack.tabLabels.
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {TabBar} from '../../../src/navigation/TabBar';
import {TAB_BAR_MAX_WIDTH} from '../../../src/navigation/tabBarLayout';
import type {TabParamList} from '../../../src/navigation/types';
import en from '../../../src/i18n/locales/en.json';
import {setMockTranslations} from '../../harness/mocks/reactI18next';
import {renderWithTheme} from '../../harness/render';

jest.mock('react-i18next', () => require('../../harness/mocks/reactI18next'));

beforeEach(() =>
  setMockTranslations(Object.fromEntries(Object.entries(en.tabs).map(([key, text]) => [`tabs.${key}`, text]))),
);
afterEach(() => setMockTranslations({}));

const Tab = createBottomTabNavigator<TabParamList>();
const page = (words: string) => () => <Text>{words}</Text>;
const Today = page('today page');
const Calendar = page('calendar page');
const Stats = page('stats page');
const Habits = page('habits page');
const Money = page('money page');

const tabPress = jest.fn();
const tabLongPress = jest.fn();
beforeEach(() => {
  tabPress.mockReset();
  tabLongPress.mockReset();
});
const show = () =>
  renderWithTheme(
    <NavigationContainer>
      <Tab.Navigator
        tabBar={props => <TabBar {...props} />}
        screenOptions={{headerShown: false}}
        screenListeners={{tabPress, tabLongPress}}>
        <Tab.Screen name="TodayScreen" component={Today} />
        <Tab.Screen name="CalendarScreen" component={Calendar} />
        <Tab.Screen name="ReportsScreen" component={Stats} />
        <Tab.Screen name="HabitsScreen" component={Habits} />
        <Tab.Screen name="HomeScreen" component={Money} />
      </Tab.Navigator>
    </NavigationContainer>,
  );
const open = () => screen.getByRole('tab', {selected: true}).props['accessibilityLabel'];

it('names its five tabs, marks the open one, and a tap opens another', async () => {
  await show();
  expect(screen.getAllByRole('tab').map(tab => tab.props['accessibilityLabel'])).toEqual([
    'Today',
    'Calendar',
    'Stats',
    'Habits',
    'Money',
  ]);
  expect(open()).toBe('Today');
  await fireEvent.press(screen.getByRole('tab', {name: 'Money'}));
  expect(open()).toBe('Money');
  expect(screen.getByText('money page')).toBeTruthy();
});

it('tells the open screen of a second tap on its own tab, and of a long press', async () => {
  await show();
  await fireEvent.press(screen.getByRole('tab', {name: 'Today'}));
  expect(tabPress).toHaveBeenCalledTimes(1);
  expect(open()).toBe('Today');
  await fireEvent(screen.getByRole('tab', {name: 'Stats'}), 'longPress');
  expect(tabLongPress).toHaveBeenCalledTimes(1);
  expect(open()).toBe('Today');
});

it('stays where it is when a screen holds the tap back', async () => {
  tabPress.mockImplementation((event: {preventDefault: () => void}) => event.preventDefault());
  await show();
  await act(async () => fireEvent.press(screen.getByRole('tab', {name: 'Stats'})));
  expect(open()).toBe('Today');
});

it('stands in the middle of a phone held sideways, no wider than it needs to be', async () => {
  await show();
  const width = screen.getByTestId('tab-bar').parent;
  expect(StyleSheet.flatten(width?.props['style'])).toMatchObject({width: '100%', maxWidth: TAB_BAR_MAX_WIDTH});
  expect(StyleSheet.flatten(width?.parent?.props['style'])).toMatchObject({position: 'absolute', alignItems: 'center'});
});
