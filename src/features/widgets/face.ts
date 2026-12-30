import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {accentRoles} from '../../ui/ownPalette';
import type {AccentRoles} from '../../ui/accents';

interface Face {
  card: string;
  raise: string;
  quiet: string;
  mark: string;
}

/** A widget's colours in both themes: those of the app's own deep card, in the accent or the colour that was picked. */
export const widgetFaces = (): {light: Face; dark: Face} => {
  const own = ownColorsPreference.get();
  const rolesIn = (theme: 'light' | 'dark'): AccentRoles => accentRoles(accentPreference.get(), own, theme);
  const face = (roles: AccentRoles): Face => ({
    card: roles.hero,
    raise: roles.heroRaise,
    quiet: roles.onHeroQuiet,
    mark: roles.heroAccent,
  });
  return {light: face(rolesIn('light')), dark: face(rolesIn('dark'))};
};
