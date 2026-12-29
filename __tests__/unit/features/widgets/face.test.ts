/** A widget's colours: the app's own deep card, in the accent that was picked. */
import {ACCENTS} from '../../../../src/ui/accents';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {widgetFaces} from '../../../../src/features/widgets/face';

const before = accentPreference.get();
afterEach(() => accentPreference.set(before));

it('follows the accent, in both themes', () => {
  accentPreference.set('blue');
  const {light, dark} = ACCENTS.blue;
  expect(widgetFaces()).toEqual({
    light: {card: light.hero, raise: light.heroRaise, quiet: light.onHeroQuiet, mark: light.heroAccent},
    dark: {card: dark.hero, raise: dark.heroRaise, quiet: dark.onHeroQuiet, mark: dark.heroAccent},
  });
  const blue = widgetFaces();
  accentPreference.set('pink');
  expect(widgetFaces()).not.toEqual(blue);
});
