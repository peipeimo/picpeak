/**
 * Arrange photos dialog: loads the gallery in photographer's order, lets the
 * admin move a photo (arrows; drag uses the same moveItem), and saves exactly
 * the new order. Save stays off until something changed.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const getEventPhotos = vi.fn();
const savePhotoOrder = vi.fn();
vi.mock('../../../services/photos.service', () => ({
  photosService: {
    getEventPhotos: (...a: unknown[]) => getEventPhotos(...a),
    savePhotoOrder: (...a: unknown[]) => savePhotoOrder(...a),
  },
}));
vi.mock('../AdminAuthenticatedImage', () => ({
  AdminAuthenticatedImage: ({ alt }: { alt?: string }) => <img alt={alt} />,
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// One stable t, like the real hook (a new one per render would re-run effects).
const { t } = vi.hoisted(() => ({
  t: (_key: string, fallback?: string, opts?: Record<string, unknown>) =>
    (fallback || _key).replace('{{count}}', String(opts?.count ?? '')),
}));
vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t }),
}));

import { PhotoArrangeModal } from '../PhotoArrangeModal';

const photo = (id: number) => ({
  id, filename: `${id}.jpg`, original_filename: `IMG_${id}.jpg`, path: '', url: '',
  thumbnail_url: `/admin/photos/1/thumbnail/${id}`, type: 'individual', size: 1, uploaded_at: '2026-01-01',
});

const order = () => within(screen.getByTestId('arrange-grid')).getAllByRole('img').map((i) => i.getAttribute('alt'));

describe('PhotoArrangeModal', () => {
  beforeEach(() => {
    getEventPhotos.mockReset().mockResolvedValue([photo(1), photo(2), photo(3)]);
    savePhotoOrder.mockReset().mockResolvedValue({ updated: 2, total: 3 });
  });

  it("asks for the photographer's order and shows it", async () => {
    render(<PhotoArrangeModal isOpen eventId={7} categories={[]} onClose={() => {}} onSaved={() => {}} />);
    await waitFor(() => expect(order()).toEqual(['IMG_1.jpg', 'IMG_2.jpg', 'IMG_3.jpg']));
    expect(getEventPhotos).toHaveBeenCalledWith(7, { sort: 'custom', category_id: undefined });
  });

  it('moves a photo and saves exactly the new order', async () => {
    const onSaved = vi.fn();
    render(<PhotoArrangeModal isOpen eventId={7} categories={[]} onClose={() => {}} onSaved={onSaved} />);
    await waitFor(() => expect(order()).toHaveLength(3));

    const save = screen.getByRole('button', { name: 'Save order' });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getAllByRole('button', { name: 'Move later' })[0]);
    expect(order()).toEqual(['IMG_2.jpg', 'IMG_1.jpg', 'IMG_3.jpg']);

    fireEvent.click(save);
    await waitFor(() => expect(savePhotoOrder).toHaveBeenCalledWith(7, [2, 1, 3]));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it('offers only the tabs that hold photos in this gallery', async () => {
    getEventPhotos.mockResolvedValue([{ ...photo(1), category_id: 12 }, { ...photo(2), category_id: 12 }]);
    render(<PhotoArrangeModal isOpen eventId={7}
      categories={[{ id: 1, name: 'Ceremony' }, { id: 12, name: 'Ceremony' }, { id: 13, name: 'Reception' }]}
      onClose={() => {}} onSaved={() => {}} />);
    await waitFor(() => expect(order()).toHaveLength(2));
    const options = within(screen.getByRole('combobox')).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(['', '12']);
  });

  it('loads one tab when a category is picked', async () => {
    getEventPhotos.mockResolvedValue([{ ...photo(1), category_id: 12 }, photo(2), photo(3)]);
    render(<PhotoArrangeModal isOpen eventId={7} categories={[{ id: 12, name: 'Ceremony' }]} onClose={() => {}} onSaved={() => {}} />);
    await waitFor(() => expect(order()).toHaveLength(3));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '12' } });
    await waitFor(() => expect(getEventPhotos).toHaveBeenLastCalledWith(7, { sort: 'custom', category_id: '12' }));
  });
});
