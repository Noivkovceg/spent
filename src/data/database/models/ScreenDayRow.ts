import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** One day of the phone's use (schema v10). `spans` and `apps` are packed by domain/screenTime. */
export class ScreenDayRow extends Model {
  static table = 'screen_days';

  @text('user_id') userId!: string;
  @text('day') day!: string;
  @field('ms') ms!: number;
  @field('unlocks') unlocks!: number;
  @text('spans') spans!: string;
  @text('apps') apps!: string;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
