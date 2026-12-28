import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** A budget for time (schema v8): so many minutes a week, at least or at most. */
export class TimeGoal extends Model {
  static table = 'time_goals';

  @text('user_id') userId!: string;
  @text('title') title!: string;
  @text('category_id') categoryId!: string | null;
  @text('kind') kind!: string;
  @field('minutes') minutes!: number;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
