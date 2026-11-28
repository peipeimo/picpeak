/**
 * Arrange photos: PUT /api/admin/photos/:eventId/photos/order.
 *
 * The ids sent keep the slots they already occupy, refilled in the new
 * order, so arranging one tab moves nothing else; never-arranged photos get
 * positions after the arranged ones (oldest upload first), where the gallery
 * already showed them; the gallery then defaults to "Photographer's order";
 * the admin list sorts the same way with ?sort=custom.
 */

const path = require('path');
const fs = require('fs');
const os = require('os');

process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_PATH = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), 'picpeak-photo-order-')), 'db.sqlite',
);
process.env.JWT_SECRET = process.env.JWT_SECRET || 'photo-order-test-secret';
process.env.STORAGE_PATH = fs.mkdtempSync(path.join(os.tmpdir(), 'picpeak-photo-order-storage-'));

const request = require('supertest');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { bootCrmDb, seedMinimal } = require('../integration/helpers/crmDb');
const { reslot } = require('../../src/services/photoOrderService');

describe('reslot (pure)', () => {
  it('refills only the slots of the photos being arranged', () => {
    // a b c d e, arrange the subset [d, b] → b and d swap, rest untouched
    const pos = reslot([1, 2, 3, 4, 5], [4, 2]);
    expect([...pos.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id)).toEqual([1, 4, 3, 2, 5]);
  });

  it('reorders everything when given everything', () => {
    const pos = reslot([1, 2, 3], [3, 1, 2]);
    expect([...pos.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id)).toEqual([3, 1, 2]);
  });

  it('refuses repeats and foreign ids', () => {
    expect(() => reslot([1, 2, 3], [1, 1])).toThrow(/repeat/);
    expect(() => reslot([1, 2, 3], [1, 9])).toThrow(/not in this gallery/);
  });
});

describe('PUT /:eventId/photos/order', () => {
  let db; let cleanup; let app; let eventId; let otherEventId; let adminToken;
  let catA; let catB; let ids;

  const unwrap = (rows) => { const r = rows[0]; return typeof r === 'object' && r !== null ? r.id : r; };

  const seedEvent = async (slug) => unwrap(await db('events').insert({
    slug, event_type: 'wedding', event_name: `Order ${slug}`, event_date: '2026-09-01',
    host_email: 'host@example.com', admin_email: 'admin@example.com', password_hash: 'x',
    share_link: `/gallery/${slug}/share`, share_token: `${slug}-share`,
    expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
    is_active: 1, is_archived: 0, is_draft: 0, created_at: new Date().toISOString(),
  }).returning('id'));

  const addPhoto = async (event, name, category, sortOrder, uploadedAt) => unwrap(await db('photos').insert({
    event_id: event, filename: name, path: `x/${name}`, type: 'individual',
    category_id: category, sort_order: sortOrder, uploaded_at: uploadedAt,
  }).returning('id'));

  const save = (photoIds, event = eventId) => request(app)
    .put(`/api/admin/photos/${event}/photos/order`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ photoIds });

  // The app's rule: arranged first, then the rest oldest upload first.
  const order = async () => (await db('photos').where({ event_id: eventId })
    .orderByRaw('CASE WHEN sort_order IS NULL THEN 1 ELSE 0 END')
    .orderBy('sort_order', 'asc').orderBy('uploaded_at', 'asc')
    .select('filename')).map((r) => r.filename);

  beforeAll(async () => {
    ({ db, cleanup } = await bootCrmDb());
    await seedMinimal(db);
    eventId = await seedEvent('order-event');
    otherEventId = await seedEvent('order-other');
    catA = unwrap(await db('photo_categories').insert({
      event_id: eventId, name: 'Ceremony', slug: 'ord-ceremony', is_global: false, created_at: new Date().toISOString(),
    }).returning('id'));
    catB = unwrap(await db('photo_categories').insert({
      event_id: eventId, name: 'Reception', slug: 'ord-reception', is_global: false, created_at: new Date().toISOString(),
    }).returning('id'));

    const superRole = await db('roles').where({ name: 'super_admin' }).first();
    const rootId = unwrap(await db('admin_users').insert({
      username: 'order-admin', email: 'order-admin@example.com',
      password_hash: await bcrypt.hash('Order12345', 4), role_id: superRole.id, is_active: 1,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).returning('id'));
    adminToken = jwt.sign(
      { id: rootId, username: 'order-admin', type: 'admin', role: 'super_admin', loginTime: Date.now() },
      process.env.JWT_SECRET, { expiresIn: '1h', issuer: 'picpeak-auth' },
    );

    app = express();
    app.use(express.json());
    app.use('/api/admin/photos', require('../../src/routes/adminPhotos'));
  }, 120000);

  afterAll(async () => { if (cleanup) await cleanup(); });

  beforeEach(async () => {
    await db('photos').where({ event_id: eventId }).del();
    await db('events').where({ id: eventId }).update({ default_photo_sort: 'upload_date_desc' });
    // Ceremony a1 a2, Reception b1 b2 arranged 1-4; n1 n2 never arranged.
    ids = {
      a1: await addPhoto(eventId, 'a1.jpg', catA, 1, '2026-01-01 10:00:00'),
      a2: await addPhoto(eventId, 'a2.jpg', catA, 2, '2026-01-01 09:00:00'),
      b1: await addPhoto(eventId, 'b1.jpg', catB, 3, '2026-01-01 08:00:00'),
      b2: await addPhoto(eventId, 'b2.jpg', catB, 4, '2026-01-01 07:00:00'),
      n2: await addPhoto(eventId, 'n2.jpg', catB, null, '2026-03-01 00:00:00'),
      n1: await addPhoto(eventId, 'n1.jpg', catB, null, '2026-02-01 00:00:00'),
    };
  });

  it('arranging one tab leaves the other tab where it was', async () => {
    const res = await save([ids.a2, ids.a1]);
    expect(res.status).toBe(200);
    expect(await order()).toEqual(['a2.jpg', 'a1.jpg', 'b1.jpg', 'b2.jpg', 'n1.jpg', 'n2.jpg']);
  });

  it('places never-arranged photos where the gallery showed them, then arranges', async () => {
    // Reception as shown today: b1 b2 n1 n2 → move the newest upload to the front.
    const res = await save([ids.n2, ids.b1, ids.b2, ids.n1]);
    expect(res.status).toBe(200);
    expect(await order()).toEqual(['a1.jpg', 'a2.jpg', 'n2.jpg', 'b1.jpg', 'b2.jpg', 'n1.jpg']);
    expect(await db('photos').where({ event_id: eventId }).whereNull('sort_order').count('* as n').first())
      .toMatchObject({ n: 0 });
  });

  it("makes Photographer's order the gallery default", async () => {
    await save([ids.a1, ids.a2]);
    expect((await db('events').where({ id: eventId }).first()).default_photo_sort).toBe('custom_asc');
  });

  it('the admin list sorts by it with ?sort=custom', async () => {
    await save([ids.b2, ids.b1], eventId);
    const res = await request(app).get(`/api/admin/photos/${eventId}/photos?sort=custom`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.photos.map((p) => p.filename)).toEqual(['a1.jpg', 'a2.jpg', 'b2.jpg', 'b1.jpg', 'n1.jpg', 'n2.jpg']);
    expect(res.body.photos[0].sort_order).toBe(1);
  });

  it('rejects ids from another gallery, repeats and bad bodies, changing nothing', async () => {
    const foreign = await addPhoto(otherEventId, 'x.jpg', null, null, '2026-01-01 00:00:00');
    for (const body of [[ids.a1, foreign], [ids.a1, ids.a1], [], ['1']]) {
      const res = await save(body);
      expect(res.status).toBe(400);
    }
    expect(await order()).toEqual(['a1.jpg', 'a2.jpg', 'b1.jpg', 'b2.jpg', 'n1.jpg', 'n2.jpg']);
    expect(await db('photos').where({ event_id: eventId }).whereNull('sort_order').count('* as n').first())
      .toMatchObject({ n: 2 });
    expect((await db('events').where({ id: eventId }).first()).default_photo_sort).toBe('upload_date_desc');
  });
});
