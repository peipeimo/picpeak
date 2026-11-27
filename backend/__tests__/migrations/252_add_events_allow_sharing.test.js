/**
 * events.allow_sharing (gallery Share button switch): added once, default on,
 * so every existing gallery shows the button until the admin turns it off.
 */
const knex = require('knex');
const migration = require('../../migrations/core/252_add_events_allow_sharing');

test('adds allow_sharing default true, idempotently, and drops it on down', async () => {
  const db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
  try {
    await db.schema.createTable('events', (t) => { t.increments('id'); t.string('slug'); });
    await db('events').insert({ slug: 'existing' });
    await migration.up(db);
    await migration.up(db);
    expect(Boolean((await db('events').where({ slug: 'existing' }).first()).allow_sharing)).toBe(true);
    await db('events').insert({ slug: 'new', allow_sharing: false });
    expect(Boolean((await db('events').where({ slug: 'new' }).first()).allow_sharing)).toBe(false);
    await migration.down(db);
    expect(await db.schema.hasColumn('events', 'allow_sharing')).toBe(false);
  } finally {
    await db.destroy();
  }
});

test('is a no-op without an events table', async () => {
  const db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
  try {
    await migration.up(db);
    await migration.down(db);
  } finally {
    await db.destroy();
  }
});
