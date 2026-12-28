import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** What a block really was on one day (schema v8): a correction of the schedule, or a block outside it. */
export class Block extends Model {
  static table = 'blocks';

  @text('user_id') userId!: string;
  @text('rule_id') ruleId!: string | null;
  @text('title') title!: string;
  @text('category_id') categoryId!: string | null;
  @text('color') color!: string;
  @text('day') day!: string;
  @field('start_at') startAt!: number;
  @field('end_at') endAt!: number;
  @field('skipped') skipped!: boolean;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
