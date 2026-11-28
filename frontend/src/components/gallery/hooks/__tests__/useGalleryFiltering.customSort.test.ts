import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useGalleryFiltering, type GalleryFilterOptions } from '../useGalleryFiltering';
import type { Photo } from '../../../../types';

function makePhoto(id: number, sortOrder: number | null, uploadedAt: string, categoryId: number | null = null): Photo {
  return {
    id,
    filename: `${id}.jpg`,
    url: `/api/gallery/x/photo/${id}`,
    thumbnail_url: `/api/gallery/x/thumbnail/${id}`,
    type: 'individual',
    size: 1,
    uploaded_at: uploadedAt,
    sort_order: sortOrder,
    category_id: categoryId,
  } as Photo;
}

// Upload order deliberately differs from the photographer's order.
const photos: Photo[] = [
  makePhoto(1, 3, '2026-01-01T09:00:00Z', 10),
  makePhoto(2, null, '2026-03-01T00:00:00Z', 10),
  makePhoto(3, 1, '2026-01-01T12:00:00Z', 10),
  makePhoto(4, null, '2026-02-01T00:00:00Z', 11),
  makePhoto(5, 2, '2026-01-01T08:00:00Z', 11),
];

const baseOptions: GalleryFilterOptions = {
  sourcePhotos: photos,
  folderId: null,
  selectedCategoryId: null,
  searchTerm: '',
  sortBy: 'custom',
  sortDesc: false,
  watermarkEnabled: false,
  slug: 'x',
  activeFilters: [],
  activeColorFilters: [],
  mediaFilter: 'all',
  isGuestIdentityMode: false,
  myFeedbackPhotoIds: { liked: new Set(), favorited: new Set(), rated: new Set(), commented: new Set() },
  selectedPersonIds: [],
  peopleMatchAny: false,
};

describe("useGalleryFiltering photographer's order", () => {
  it('puts arranged photos in sort_order, then unarranged ones oldest upload first', () => {
    const { result } = renderHook(() => useGalleryFiltering(baseOptions));
    expect(result.current.map((p) => p.id)).toEqual([3, 5, 1, 4, 2]);
  });

  it('ignores the direction toggle', () => {
    const { result } = renderHook(() => useGalleryFiltering({ ...baseOptions, sortDesc: true }));
    expect(result.current.map((p) => p.id)).toEqual([3, 5, 1, 4, 2]);
  });

  it('keeps the order inside one tab', () => {
    const { result } = renderHook(() => useGalleryFiltering({ ...baseOptions, selectedCategoryId: 10 }));
    expect(result.current.map((p) => p.id)).toEqual([3, 1, 2]);
  });

  it('leaves the other sorts alone', () => {
    const { result } = renderHook(() => useGalleryFiltering({ ...baseOptions, sortBy: 'date', sortDesc: true }));
    expect(result.current.map((p) => p.id)).toEqual([2, 4, 3, 1, 5]);
  });
});
