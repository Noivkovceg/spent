import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** One stretch of time (schema v7), timed or typed in. */
export class TimeEntry extends Model {
  static table = 'time_entries';

  static associations = {
    tasks: {type: 'belongs_to' as const, key: 'task_id'},
  };

  @text('user_id') userId!: string;
  @text('task_id') taskId!: string | null;
  /** '' while nobody has said what it was. */
  @text('title') title!: string;
  @text('category_id') categoryId!: string | null;
  /** Epoch milliseconds. */
  @field('start_at') startAt!: number;
  /** Epoch milliseconds; null while the timer runs. */
  @field('end_at') endAt!: number | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
