import type {AppKind} from '../../domain/appKinds';
import type {IconName} from '../../ui/atoms/IconRegistry';

/** How each kind of app is drawn: its icon, and a colour that reads on both themes. */
export const APP_KIND_LOOKS: Readonly<Record<AppKind, {icon: IconName; color: string}>> = {
  other: {icon: 'shapes', color: '#758595'},
  study: {icon: 'graduation-cap', color: '#3D9960'},
  work: {icon: 'briefcase', color: '#3A85B5'},
  chat: {icon: 'message-circle', color: '#2F9C95'},
  social: {icon: 'users', color: '#B5543A'},
  video: {icon: 'clapperboard', color: '#C0485E'},
  music: {icon: 'music', color: '#8A63B8'},
  reading: {icon: 'book-open', color: '#A5782E'},
  games: {icon: 'gamepad-2', color: '#6473C4'},
  maps: {icon: 'map', color: '#6E8E55'},
  shopping: {icon: 'shopping-bag', color: '#B8588F'},
};
