import palette from '../../../assets/jsons/categoryColors.json';

/** Colours out of the app's own palette (assets/jsons/categoryColors.json) for blocks nobody has coloured yet. */
export const BLOCK_COLORS = {work: '#4588BB', commute: '#A67C20', sleep: '#9575B8'} as const;

/** The order in which a new block is offered a colour: ones that are told apart at a glance first. */
const OFFERED = [
  BLOCK_COLORS.work,
  BLOCK_COLORS.commute,
  BLOCK_COLORS.sleep,
  '#3D9960',
  '#BF6B30',
  '#3D9090',
  '#D05080',
];

/** A colour for a new block that no other block has yet. */
export const freshColor = (used: readonly string[]): string =>
  [...OFFERED, ...Object.keys(palette)].find(color => !used.includes(color)) ?? BLOCK_COLORS.work;
