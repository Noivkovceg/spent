import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** The user’s own words about a month (schema v8). */
export class MonthReview extends Model {
  static table = 'month_reviews';

  @text('user_id') userId!: string;
  @text('month') month!: string;
  @text('went_well') wentWell!: string;
  @text('to_change') toChange!: string;
  @field('finished_at') finishedAt!: number | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
