import type {ParseKeys} from 'i18next';
import type {HabitFields} from '../../data/services/habitService';
import type {IconName} from '../../ui/atoms/IconRegistry';

/** A habit offered ready made on an empty page; everything about it can be changed later. */
interface ReadyHabit {
  key: string;
  title: ParseKeys;
  unit?: ParseKeys;
  icon: IconName;
  /** One of the category colours (categoryColors.json). */
  color: string;
  fields: Partial<Pick<HabitFields, 'kind' | 'target' | 'targetKind' | 'times' | 'perDays'>>;
}

export const READY_HABITS: readonly ReadyHabit[] = [
  {key: 'read', title: 'habits.readyRead', icon: 'book-open', color: '#9575B8', fields: {}},
  {
    key: 'exercise',
    title: 'habits.readyExercise',
    icon: 'dumbbell',
    color: '#D25555',
    fields: {times: 3, perDays: 7},
  },
  {
    key: 'water',
    title: 'habits.readyWater',
    unit: 'habits.readyGlasses',
    icon: 'droplet',
    color: '#4588BB',
    fields: {kind: 'number', target: 8},
  },
  {key: 'walk', title: 'habits.readyWalk', icon: 'footprints', color: '#4D8D50', fields: {}},
  {key: 'sleep', title: 'habits.readySleep', icon: 'moon', color: '#5585A5', fields: {}},
  {key: 'tidy', title: 'habits.readyTidy', icon: 'home', color: '#BF6B30', fields: {times: 1, perDays: 7}},
];
