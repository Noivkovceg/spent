/** The colours picked by hand are kept, and what is no colour in the store is left out. */
import {StorageService} from '../../../src/platform/storage';
import {hasOwnColors, NO_OWN_COLORS, ownColorsPreference, withColor} from '../../../src/ui/ownColors';

const reread = (text: string) => {
  StorageService.setItemSync('ownColors', text);
  ownColorsPreference.invalidate();
  return ownColorsPreference.get();
};

it('keeps the accent for both themes and the rest for one', () => {
  const own = withColor(withColor(NO_OWN_COLORS, 'dark', 'accent', '#112233'), 'dark', 'page', '#445566');
  expect(own).toEqual({accent: '#112233', light: {}, dark: {page: '#445566'}});
  ownColorsPreference.set(own);
  ownColorsPreference.invalidate();
  expect(ownColorsPreference.get()).toEqual(own);
  expect(hasOwnColors(own)).toBe(true);
});

it('gives a colour back', () => {
  const own = {accent: '#112233', light: {text: '#000000'}, dark: {}};
  const back = withColor(withColor(own, 'light', 'accent', null), 'light', 'text', null);
  expect(back).toEqual(NO_OWN_COLORS);
  expect(hasOwnColors(back)).toBe(false);
});

it('leaves out what is no colour, and starts afresh from what cannot be read', () => {
  expect(reread('{"accent":"red","light":{"page":"#FFEEDD","card":7},"dark":null}')).toEqual({
    light: {page: '#FFEEDD'},
    dark: {},
  });
  expect(reread('null')).toEqual(NO_OWN_COLORS);
  expect(reread('{broken')).toEqual(NO_OWN_COLORS);
});
