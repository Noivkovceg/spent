import {Model, Relation} from '@nozbe/watermelondb';
import {field, text, immutableRelation, date, readonly} from '@nozbe/watermelondb/decorators';
import type {Category} from './Category';
import type {User} from './User';

export class Expense extends Model {
  static table = 'expenses';

  static associations = {
    categories: {type: 'belongs_to' as const, key: 'category_id'},
    users: {type: 'belongs_to' as const, key: 'user_id'},
    refunds: {type: 'has_many' as const, foreignKey: 'expense_id'},
  };

  @text('title') title!: string;
  @field('amount') amount!: number;
  @text('description') description?: string;
  @text('category_id') categoryId!: string;
  @text('user_id') userId!: string;
  @text('date') date!: string;
  /** v5: the account it was paid from; the user's default account in 2.8. */
  @text('account_id') accountId!: string;
  /** v6 (P9): the recurring rule this row was made from; null when entered by hand. */
  @text('recurring_id') recurringId!: string | null;
  /** v7: what the user was doing when they paid (a time entry), or null. */
  @text('time_entry_id') timeEntryId!: string | null;
  /** v9: what was handed over when it was another currency (domain/types PaidIn); null otherwise. */
  @text('paid_currency') paidCurrency!: string | null;
  @field('paid_amount') paidAmount!: number | null;
  @field('paid_rate') paidRate!: number | null;
  /** v12: the pictures of its receipt, packed (domain/diary); null for none. */
  @text('receipts') receipts!: string | null;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;

  @immutableRelation('categories', 'category_id') category!: Relation<Category>;
  @immutableRelation('users', 'user_id') user!: Relation<User>;
}
