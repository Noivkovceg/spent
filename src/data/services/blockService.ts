import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Block} from '../database/models/Block';
import {BlockRule} from '../database/models/BlockRule';
import {assertUserId} from './assertUserId';
import {assertDay, assertMinute, assertPlanCategory, assertTitle, named, refuseIf} from './planRules';
import {shiftIsoDay} from '../../domain/dates';
import type {BlockData, BlockRuleData} from '../../domain/blocks';
import type {IsoDay} from '../../domain/types';

/**
 * Time blocks (schema v8): the weekly schedule, and what really happened on a day. Changing the
 * schedule never rewrites a day that has passed: the old line ends yesterday and a new one starts today.
 */

export type BlockRuleFields = Pick<
  BlockRuleData,
  'title' | 'categoryId' | 'color' | 'days' | 'startMinute' | 'endMinute'
>;
export type BlockFields = Pick<BlockData, 'title' | 'categoryId' | 'color' | 'day' | 'startAt' | 'endAt'>;

const rulesOf = () => database.get<BlockRule>('block_rules');
const blocksOf = () => database.get<Block>('blocks');

const toRuleData = (rule: BlockRule): BlockRuleData => ({
  id: rule.id,
  userId: rule.userId,
  title: rule.title,
  categoryId: rule.categoryId || null,
  color: rule.color,
  days: rule.days,
  startMinute: rule.startMinute,
  endMinute: rule.endMinute,
  // Both are written from a checked day, here and by a restore.
  fromDay: rule.fromDay as IsoDay,
  untilDay: (rule.untilDay || null) as IsoDay | null,
});

const toBlockData = (block: Block): BlockData => ({
  id: block.id,
  userId: block.userId,
  ruleId: block.ruleId || null,
  title: block.title,
  categoryId: block.categoryId || null,
  color: block.color,
  // Written from a checked day, here and by a restore.
  day: block.day as IsoDay,
  startAt: block.startAt,
  endAt: block.endAt,
  skipped: block.skipped,
});

const assertRule = async (userId: string, fields: Partial<BlockRuleFields>): Promise<void> => {
  assertTitle(fields.title);
  refuseIf(fields.days !== undefined && !(fields.days > 0 && fields.days <= 127), 'noDays');
  assertMinute(fields.startMinute);
  assertMinute(fields.endMinute);
  await assertPlanCategory(userId, fields.categoryId);
};

const assertBlock = async (userId: string, fields: Partial<BlockFields>): Promise<void> => {
  assertTitle(fields.title);
  assertDay(fields.day);
  refuseIf(
    fields.startAt !== undefined && fields.endAt !== undefined && fields.endAt <= fields.startAt,
    'endBeforeStart',
  );
  await assertPlanCategory(userId, fields.categoryId);
};

const prepareRule = (userId: string, fields: BlockRuleFields, fromDay: IsoDay, id: string): BlockRule =>
  rulesOf().prepareCreate(rule => {
    rule._raw.id = id;
    rule.userId = userId;
    rule.title = fields.title.trim();
    rule.categoryId = fields.categoryId;
    rule.color = fields.color;
    rule.days = fields.days;
    rule.startMinute = fields.startMinute;
    rule.endMinute = fields.endMinute;
    rule.fromDay = fromDay;
    rule.untilDay = null;
  });

/** Adds a line to the weekly schedule, from `today` on. Returns its id. */
export const createBlockRule = async (userId: string, fields: BlockRuleFields, today: IsoDay): Promise<string> => {
  assertUserId(userId, 'block');
  const id = nanoid(24);
  await database.write(async () => {
    await assertRule(userId, fields);
    await database.batch(prepareRule(userId, fields, today, id));
  });
  return id;
};

/** What was said about a rule's days from `day` on. */
const correctionsFrom = (ruleId: string, day: IsoDay): Promise<Block[]> =>
  blocksOf()
    .query(Q.where('rule_id', ruleId), Q.where('day', Q.gte(day)))
    .fetch();

/**
 * Changes a line of the schedule from `today` on. A line already in use is ended yesterday and
 * carried on by a new one, whose id is returned; one that only starts today is changed as it is.
 */
export const updateBlockRule = async (
  ruleId: string,
  patch: Partial<BlockRuleFields>,
  today: IsoDay,
): Promise<string> => {
  const fields = named(patch);
  let id = ruleId;
  await database.write(async () => {
    const rule = await rulesOf().find(ruleId);
    await assertRule(rule.userId, fields);
    if (Object.keys(fields).length === 0) {
      return;
    }
    if (rule.fromDay >= today) {
      await rule.update(r => Object.assign(r, fields, fields.title === undefined ? {} : {title: fields.title.trim()}));
      return;
    }
    id = nanoid(24);
    await database.batch(
      rule.prepareUpdate(r => {
        r.untilDay = shiftIsoDay(today, -1);
      }),
      prepareRule(rule.userId, {...toRuleData(rule), ...fields}, today, id),
      ...(await correctionsFrom(ruleId, today)).map(block =>
        block.prepareUpdate(b => {
          b.ruleId = id;
        }),
      ),
    );
  });
  return id;
};

/** Takes a line off the schedule from `today` on. The days behind it keep their blocks. */
export const endBlockRule = async (ruleId: string, today: IsoDay): Promise<void> => {
  await database.write(async () => {
    const rule = await rulesOf().find(ruleId);
    const ahead = await correctionsFrom(ruleId, today);
    await database.batch(
      rule.fromDay >= today
        ? rule.prepareDestroyPermanently()
        : rule.prepareUpdate(r => {
            r.untilDay = shiftIsoDay(today, -1);
          }),
      ...ahead.map(block => block.prepareDestroyPermanently()),
    );
  });
};

/**
 * Says what a rule's block really was on `day`: other times, or that it did not happen. Said again,
 * it replaces what was said before. Returns the row's id.
 */
export const correctBlock = async (
  ruleId: string,
  day: IsoDay,
  what: {startAt: number; endAt: number; skipped?: boolean},
): Promise<string> => {
  let id = '';
  await database.write(async () => {
    const rule = await rulesOf().find(ruleId);
    await assertBlock(rule.userId, {day, startAt: what.startAt, endAt: what.endAt});
    const [said] = await blocksOf().query(Q.where('rule_id', ruleId), Q.where('day', day)).fetch();
    const times = (block: Block): void => {
      block.startAt = what.startAt;
      block.endAt = what.endAt;
      block.skipped = what.skipped ?? false;
    };
    if (said) {
      id = said.id;
      await said.update(times);
      return;
    }
    const made = await blocksOf().create(block => {
      block.userId = rule.userId;
      block.ruleId = ruleId;
      block.title = rule.title;
      block.categoryId = rule.categoryId;
      block.color = rule.color;
      block.day = day;
      times(block);
    });
    id = made.id;
  });
  return id;
};

/** Adds a block to one day only. Returns its id. */
export const createBlock = async (userId: string, fields: BlockFields): Promise<string> => {
  assertUserId(userId, 'block');
  const id = nanoid(24);
  await database.write(async () => {
    await assertBlock(userId, fields);
    await blocksOf().create(block => {
      block._raw.id = id;
      block.userId = userId;
      block.ruleId = null;
      block.title = fields.title.trim();
      block.categoryId = fields.categoryId;
      block.color = fields.color;
      block.day = fields.day;
      block.startAt = fields.startAt;
      block.endAt = fields.endAt;
      block.skipped = false;
    });
  });
  return id;
};

/** Changes what one day's block was. */
export const updateBlock = async (blockId: string, patch: Partial<BlockFields>): Promise<void> => {
  const fields = named(patch);
  await database.write(async () => {
    const block = await blocksOf().find(blockId);
    await assertBlock(block.userId, {startAt: block.startAt, endAt: block.endAt, ...fields});
    if (Object.keys(fields).length > 0) {
      await block.update(b => Object.assign(b, fields, fields.title === undefined ? {} : {title: fields.title.trim()}));
    }
  });
};

/** Removes one day's block. For a rule's day that means: back to the schedule. */
export const deleteBlock = async (blockId: string): Promise<void> => {
  await database.write(async () => {
    const block = await blocksOf().find(blockId);
    await block.destroyPermanently();
  });
};

/** Every line of the schedule, ended ones included: the days behind them still need theirs. */
export const getBlockRules = async (userId: string): Promise<BlockRuleData[]> =>
  (await rulesOf().query(Q.where('user_id', userId), Q.sortBy('start_minute', Q.asc)).fetch()).map(toRuleData);

/** What was said about the days `from` to `to`, the day before included: a night reaches into the next. */
export const getBlocks = async (userId: string, from: IsoDay, to: IsoDay): Promise<BlockData[]> =>
  (
    await blocksOf()
      .query(
        Q.where('user_id', userId),
        Q.where('day', Q.gte(shiftIsoDay(from, -1))),
        Q.where('day', Q.lte(to)),
        Q.sortBy('start_at', Q.asc),
      )
      .fetch()
  ).map(toBlockData);
