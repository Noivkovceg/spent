/**
 * Colour roles (design audit 2026-12, B1 spec C; X2, X3, X5, X6, X7). Callers
 * pick a colour by what it means (positive, owed, attention, danger …), never
 * by hue. Both palettes define every role. Spent draws them in the design's
 * colours, `positive` in its green. `onInk` is the old
 * `buttonText`, renamed: the label on an ink fill.
 */
import React from 'react';
import {act, renderHook} from '@testing-library/react-native';
import {ThemeProvider, useTheme, type ThemeColors} from '../../../../src/ui/context/ThemeContext';

const ROLES = [
  'positive',
  'positiveFill',
  'onPositiveFill',
  'owed',
  'attention',
  'danger',
  'onDanger',
  'error',
  'divider',
  'controlFill',
  'disabledFill',
  'onDisabled',
  'onInk',
  'scrim',
] as const satisfies ReadonlyArray<keyof ThemeColors>;

const palettes = async (): Promise<{light: ThemeColors; dark: ThemeColors}> => {
  const {result} = await renderHook(() => useTheme(), {
    wrapper: ({children}: {children: React.ReactNode}) => <ThemeProvider>{children}</ThemeProvider>,
  });
  await act(() => result.current.setThemeMode('light'));
  const light = result.current.colors;
  await act(() => result.current.setThemeMode('dark'));
  const dark = result.current.colors;
  await act(() => result.current.setThemeMode('system'));
  return {light, dark};
};

it('both palettes define every role', async () => {
  const {light, dark} = await palettes();
  for (const role of ROLES) {
    expect([role, typeof light[role], light[role] === '']).toEqual([role, 'string', false]);
    expect([role, typeof dark[role], dark[role] === '']).toEqual([role, 'string', false]);
  }
});

it('onInk is the old buttonText: white on the light ink, the near-black page on the dark one', async () => {
  const {light, dark} = await palettes();
  expect(light.onInk).toBe('#FFFFFF');
  expect(dark.onInk).toBe('#0B0F0D');
});

it('uses the ruled values: the green for good news and its red for danger', async () => {
  const {light, dark} = await palettes();
  expect(dark.positive).toBe('#6BD49B');
  expect(dark.positiveFill).toBe('#58C98C');
  expect(dark.onPositiveFill).toBe('#062314');
  expect(light.danger).toBe('#C2302A');
  expect(light.positive).toBe('#1B7347');
  expect(light.error).toBe(light.danger);
  expect(dark.error).toBe(dark.danger);
});

it('no caller can reach a hue by name any more', async () => {
  const {light} = await palettes();
  for (const hue of ['accentGreen', 'accentOrange', 'accentRed', 'buttonText']) {
    expect(Object.keys(light)).not.toContain(hue);
  }
});
