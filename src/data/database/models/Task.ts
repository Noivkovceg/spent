import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** Something to do (schema v7). */
export class Task extends Model {
  static table = 'tasks';

  static associations = {
    time_entries: {type: 'has_many' as const, foreignKey: 'task_id'},
  };

  @text('user_id') userId!: string;
  @text('title') title!: string;
  @text('note') note!: string;
  /** One of the user's expense categories, or null. */
  @text('category_id') categoryId!: string | null;
  /** 'YYYY-MM-DD', or null for any day. */
  @text('planned_day') plannedDay!: string | null;
  /** When it was ticked off; null while it is open. */
  @field('done_at') doneAt!: number | null;
  @field('sort_order') sortOrder!: number;
  /** v8: when in its day (minutes after midnight) and how long it should take; null when not said. */
  @field('start_minute') startMinute!: number | null;
  @field('minutes') minutes!: number | null;
  /** v8: every so many days, weeks, months or years; null for once. */
  @field('repeat_every') repeatEvery!: number | null;
  @text('repeat_unit') repeatUnit!: string | null;
  @field('repeat_days') repeatDays!: number | null;
  /** v8: the task this is a step of. */
  @text('parent_id') parentId!: string | null;
  @field('remind_minutes') remindMinutes!: number | null;
  @field('starred') starred!: boolean | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
