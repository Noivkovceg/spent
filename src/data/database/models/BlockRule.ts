import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** One line of the weekly schedule (schema v8): "Work, Monday to Friday, 9:00 to 18:00". */
export class BlockRule extends Model {
  static table = 'block_rules';

  @text('user_id') userId!: string;
  @text('title') title!: string;
  @text('category_id') categoryId!: string | null;
  @text('color') color!: string;
  @field('days') days!: number;
  @field('start_minute') startMinute!: number;
  @field('end_minute') endMinute!: number;
  @text('from_day') fromDay!: string;
  @text('until_day') untilDay!: string | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
