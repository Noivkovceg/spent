import {Model} from '@nozbe/watermelondb';
import {field, text, date, readonly} from '@nozbe/watermelondb/decorators';

/** One entry of the diary (schema v11). `labels`, `photos` and the body of a list are packed by domain/diary. */
export class DiaryEntryRow extends Model {
  static table = 'diary_entries';

  @text('user_id') userId!: string;
  @text('day') day!: string;
  @field('minute') minute!: number | null;
  @text('title') title!: string;
  @text('body') body!: string;
  @field('is_list') isList!: boolean;
  @text('color') color!: string;
  @text('labels') labels!: string;
  @text('photos') photos!: string;
  @field('pinned') pinned!: boolean;
  /** When it was put away; null while it is not. */
  @field('archived_at') archivedAt!: number | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
