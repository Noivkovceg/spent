import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** A change to make in a month (schema v8). */
export class MonthGoal extends Model {
  static table = 'month_goals';

  @text('user_id') userId!: string;
  @text('month') month!: string;
  @text('kind') kind!: string;
  @text('direction') direction!: string;
  @text('title') title!: string;
  @text('category_id') categoryId!: string | null;
  @text('habit_id') habitId!: string | null;
  @field('target') target!: number;
  @field('baseline') baseline!: number;
  @field('done_at') doneAt!: number | null;
  @field('sort_order') sortOrder!: number;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
