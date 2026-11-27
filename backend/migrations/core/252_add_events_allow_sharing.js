/**
 * Migration: per-event switch for the gallery Share button.
 *
 * The gallery header gets a Share button (copy link, the phone's share
 * sheet, email and the common social apps) that hands out the gallery's
 * own link, the same one the photographer sends the client. Default TRUE:
 * anyone who can open the gallery already holds that link, so the button
 * only makes passing it on easier. Turn it off per gallery where the
 * photographer does not want it passed around.
 *
 * Idempotent: re-runs are no-ops.
 */

exports.up = async function(knex) {
  if (!(await knex.schema.hasTable('events'))) return;
  if (await knex.schema.hasColumn('events', 'allow_sharing')) return;
  await knex.schema.alterTable('events', (table) => {
    table.boolean('allow_sharing').notNullable().defaultTo(true);
  });
};

exports.down = async function(knex) {
  if (!(await knex.schema.hasTable('events'))) return;
  if (!(await knex.schema.hasColumn('events', 'allow_sharing'))) return;
  await knex.schema.alterTable('events', (table) => {
    table.dropColumn('allow_sharing');
  });
};
