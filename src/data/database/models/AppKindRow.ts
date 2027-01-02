import {Model} from '@nozbe/watermelondb';
import {text, date, readonly} from '@nozbe/watermelondb/decorators';

/** What the user said one app is for (schema v12). `kind` is one of domain/appKinds. */
export class AppKindRow extends Model {
  static table = 'app_kinds';

  @text('user_id') userId!: string;
  @text('app') app!: string;
  @text('kind') kind!: string;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}
