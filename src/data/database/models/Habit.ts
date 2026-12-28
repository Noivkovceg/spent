import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** A habit (schema v8). */
export class Habit extends Model {
  static table = 'habits';

  @text('user_id') userId!: string;
  @text('title') title!: string;
  @text('question') question!: string;
  @text('note') note!: string;
  @text('kind') kind!: string;
  @text('unit') unit!: string;
  @field('target') target!: number;
  @text('target_kind') targetKind!: string;
  @field('times') times!: number;
  @field('per_days') perDays!: number;
  @text('category_id') categoryId!: string | null;
  @text('icon') icon!: string | null;
  @text('color') color!: string;
  @field('reminder_minute') reminderMinute!: number | null;
  @field('reminder_days') reminderDays!: number;
  @text('timer_by') timerBy!: string;
  @text('timer_title') timerTitle!: string;
  @field('timer_minutes') timerMinutes!: number;
  @field('takes_minutes') takesMinutes!: number;
  @field('archived_at') archivedAt!: number | null;
  @field('sort_order') sortOrder!: number;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
