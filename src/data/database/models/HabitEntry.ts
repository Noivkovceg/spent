import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** One habit on one day (schema v8). */
export class HabitEntry extends Model {
  static table = 'habit_entries';

  @text('user_id') userId!: string;
  @text('habit_id') habitId!: string;
  @text('day') day!: string;
  @text('state') state!: string;
  @field('value') value!: number;
  @text('source') source!: string;
  @text('note') note!: string;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
