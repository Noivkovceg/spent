import {ACCENTS} from '../../ui/accents';
import {accentPreference} from '../../ui/accentPreference';

interface Face {
  card: string;
  raise: string;
  quiet: string;
  mark: string;
}

/** A widget's colours in both themes: those of the app's own deep card, in the accent that was picked. */
export const widgetFaces = (): {light: Face; dark: Face} => {
  const {light, dark} = ACCENTS[accentPreference.get()];
  const face = (roles: typeof light | typeof dark): Face => ({
    card: roles.hero,
    raise: roles.heroRaise,
    quiet: roles.onHeroQuiet,
    mark: roles.heroAccent,
  });
  return {light: face(light), dark: face(dark)};
};
