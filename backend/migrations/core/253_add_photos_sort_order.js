/**
 * Migration: photographer's own photo order.
 *
 * `photos.sort_order` is the position the photographer gave a photo within
 * its gallery (1, 2, 3 … across the whole event: sets in menu order, each
 * set in its own order). The gallery's "Photographer's order" sort
 * (events.default_photo_sort = 'custom_asc') shows photos by it; rows
 * without one (new uploads not arranged yet) follow, oldest upload first.
 * NULL everywhere until a gallery is arranged, so nothing changes for
 * existing galleries.
 *
 * Idempotent: re-runs are no-ops.
 */

exports.up = async function(knex) {
  if (!(await knex.schema.hasTable('photos'))) return;
  if (await knex.schema.hasColumn('photos', 'sort_order')) return;
  await knex.schema.alterTable('photos', (table) => {
    table.integer('sort_order').nullable();
    table.index(['event_id', 'sort_order'], 'idx_photos_event_sort_order');
  });
};

exports.down = async function(knex) {
  if (!(await knex.schema.hasTable('photos'))) return;
  if (!(await knex.schema.hasColumn('photos', 'sort_order'))) return;
  await knex.schema.alterTable('photos', (table) => {
    table.dropIndex(['event_id', 'sort_order'], 'idx_photos_event_sort_order');
    table.dropColumn('sort_order');
  });
};
