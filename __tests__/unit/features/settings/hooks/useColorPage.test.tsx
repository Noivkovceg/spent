/** What the Colours page does with a pick: the picture first, the app when the finger is lifted (Spent 3.3). */
import React from 'react';
import {act, renderHook} from '@testing-library/react-native';
import {useColorPage} from '../../../../../src/features/settings/hooks/useColorPage';
import {ThemeProvider, useTheme} from '../../../../../src/ui/context/ThemeContext';
import {NO_OWN_COLORS, ownColorsPreference} from '../../../../../src/ui/ownColors';

const RED = {h: 0, s: 1, v: 0.6};

const show = async () => {
  const {result} = await renderHook(() => ({page: useColorPage(), theme: useTheme()}), {
    wrapper: ({children}: {children: React.ReactNode}) => <ThemeProvider>{children}</ThemeProvider>,
  });
  return result;
};
beforeEach(() => ownColorsPreference.set(NO_OWN_COLORS));

it('shows a moving finger in the picture only, and keeps the colour it is lifted on', async () => {
  const result = await show();
  const before = result.current.theme.colors.accent;
  await act(async () => result.current.page.drag(RED));
  expect(result.current.page.hex).toBe('#990000');
  expect(result.current.page.preview.accent).toBe('#990000');
  expect(result.current.theme.colors.accent).toBe(before);
  expect(ownColorsPreference.get()).toEqual(NO_OWN_COLORS);

  await act(async () => result.current.page.drop(RED));
  expect(result.current.theme.colors.accent).toBe('#990000');
  expect(result.current.page.ready).toBeNull();
  expect(result.current.page.isOwn).toBe(true);
});

it('keeps the hue of a grey, so that the mark does not jump', async () => {
  const result = await show();
  await act(async () => result.current.page.drop({h: 210, s: 0, v: 0.3}));
  expect(result.current.page.hsv).toEqual({h: 210, s: 0, v: 0.3});
});

it('keeps a background for the theme it was picked in', async () => {
  const result = await show();
  await act(async () => result.current.theme.setThemeMode('dark'));
  await act(async () => result.current.page.choose('page'));
  await act(async () => result.current.page.drop({h: 220, s: 0.8, v: 0.1}));
  const night = result.current.theme.colors.primaryBackground;
  expect(ownColorsPreference.get().dark.page).toBe(night);

  await act(async () => result.current.theme.setThemeMode('light'));
  expect(result.current.page.isOwn).toBe(false);
  expect(result.current.theme.colors.primaryBackground).toBe('#EEF2EF');
  expect(result.current.page.hex).toBe('#EEF2EF');
  await act(async () => result.current.theme.setThemeMode('system'));
});

it('says which way a colour had to move', async () => {
  const result = await show();
  await act(async () => result.current.page.drag({h: 60, s: 1, v: 1}));
  expect(result.current.page.nudged).toBe('darker');
  await act(async () => result.current.page.drag(RED));
  expect(result.current.page.nudged).toBeNull();
});

it('no longer offers to bring colours back once another is picked', async () => {
  const result = await show();
  await act(async () => result.current.page.drop(RED));
  await act(async () => result.current.page.giveAllBack());
  expect(result.current.page.undo).not.toBeNull();
  await act(async () => result.current.page.pickReady('blue'));
  expect(result.current.page.undo).toBeNull();
  await act(async () => result.current.page.pickReady('green'));
});
