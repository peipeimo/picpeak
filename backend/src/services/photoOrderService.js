/**
 * Photographer's photo order (migration 253, photos.sort_order).
 *
 * A gallery's order is one sequence across the whole event (sets in menu
 * order, each in the photographer's order). Arranging is usually done one
 * tab at a time, so saving a new order for a SUBSET of photos must not move
 * anything else: the subset keeps exactly the slots it already occupied and
 * is refilled in the new order ("reslot"). Photos never arranged (NULL) are
 * first given positions after the arranged ones, oldest upload first, which
 * is where the gallery already shows them.
 */
const { db } = require('../database/db');

/**
 * Pure: the new position for every photo of the event.
 *
 * @param {number[]} currentOrder  every photo id of the event, in today's order
 * @param {number[]} subsetNewOrder the ids being arranged, in their new order
 * @returns {Map<number, number>}  id -> 1-based position, for the whole event
 */
function reslot(currentOrder, subsetNewOrder) {
  const index = new Map(currentOrder.map((id, i) => [id, i]));
  if (new Set(subsetNewOrder).size !== subsetNewOrder.length) {
    throw new Error('photo ids repeat');
  }
  const unknown = subsetNewOrder.filter((id) => !index.has(id));
  if (unknown.length) throw new Error(`photos not in this gallery: ${unknown.slice(0, 5).join(', ')}`);

  const slots = subsetNewOrder.map((id) => index.get(id)).sort((a, b) => a - b);
  const next = currentOrder.slice();
  subsetNewOrder.forEach((id, i) => { next[slots[i]] = id; });
  return new Map(next.map((id, i) => [id, i + 1]));
}

/** Every photo id of the event in today's photographer's order. */
async function currentOrder(eventId, trx = db) {
  const rows = await trx('photos')
    .where({ event_id: eventId })
    .orderByRaw('CASE WHEN sort_order IS NULL THEN 1 ELSE 0 END')
    .orderBy('sort_order', 'asc')
    .orderBy('uploaded_at', 'asc')
    .orderBy('id', 'asc')
    .select('id', 'sort_order');
  return rows;
}

/**
 * Save a new order for `photoIds` (all or part of the event) and make
 * "Photographer's order" the gallery default. One transaction; only rows
 * whose position changes are written. Zips are untouched: their contents do
 * not depend on the order.
 */
async function saveOrder(eventId, photoIds) {
  return db.transaction(async (trx) => {
    const rows = await currentOrder(eventId, trx);
    const positions = reslot(rows.map((r) => r.id), photoIds);
    let updated = 0;
    for (const r of rows) {
      const pos = positions.get(r.id);
      if (r.sort_order !== pos) {
        await trx('photos').where({ id: r.id, event_id: eventId }).update({ sort_order: pos });
        updated += 1;
      }
    }
    await trx('events').where({ id: eventId }).update({ default_photo_sort: 'custom_asc' });
    return { updated, total: rows.length };
  });
}

module.exports = { reslot, currentOrder, saveOrder };
