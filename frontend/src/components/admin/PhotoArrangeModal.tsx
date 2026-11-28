import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, GripVertical, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button } from '../common';
import { AdminAuthenticatedImage } from './AdminAuthenticatedImage';
import { photosService, type AdminPhoto } from '../../services/photos.service';
import { moveItem, orderChanged } from '../../utils/arrangeOrder';

interface PhotoArrangeModalProps {
  isOpen: boolean;
  eventId: number;
  categories: Array<{ id: number; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Arrange photos: drag thumbnails into the photographer's order, for the
 * whole gallery or one tab at a time. Saving keeps the photos in the slots
 * they already hold (so other tabs do not move) and makes "Photographer's
 * order" the gallery default. Arrows on each tile do the same without a
 * mouse (touch, keyboard).
 */
export const PhotoArrangeModal: React.FC<PhotoArrangeModalProps> = ({
  isOpen,
  eventId,
  categories,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [categoryId, setCategoryId] = useState<string>('');
  const [photos, setPhotos] = useState<AdminPhoto[]>([]);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  // Tabs that hold photos in THIS gallery (from the "All photos" load): the
  // categories list also carries global categories this gallery never uses.
  const [usedCategoryIds, setUsedCategoryIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    photosService
      .getEventPhotos(eventId, { sort: 'custom', category_id: categoryId || undefined })
      .then((list) => {
        if (cancelled) return;
        setPhotos(list);
        setSavedIds(list.map((p) => p.id));
        if (!categoryId) setUsedCategoryIds(new Set(list.map((p) => String(p.category_id))));
      })
      .catch(() => { if (!cancelled) toast.error(t('arrange.loadFailed', 'Could not load the photos')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isOpen, eventId, categoryId, t]);

  const ids = useMemo(() => photos.map((p) => p.id), [photos]);
  const dirty = orderChanged(ids, savedIds);

  if (!isOpen) return null;

  const move = (from: number, to: number) => setPhotos((list) => moveItem(list, from, to));

  const close = () => {
    if (dirty && !window.confirm(t('arrange.discard', 'Discard the changes to the order?'))) return;
    onClose();
  };

  const save = async () => {
    setSaving(true);
    try {
      await photosService.savePhotoOrder(eventId, ids);
      setSavedIds(ids);
      toast.success(t('arrange.saved', 'Photo order saved'));
      onSaved();
    } catch {
      toast.error(t('arrange.saveFailed', 'Could not save the photo order'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-xl w-full max-w-6xl flex flex-col max-h-[92vh]">
        <div className="flex items-start justify-between gap-4 p-4 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
              {t('arrange.title', 'Arrange photos')}
            </h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t('arrange.help', "Drag photos into place, or use the arrows. Saving makes Photographer's order this gallery's default.")}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
            aria-label={t('common.close', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-neutral-200 dark:border-neutral-700">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={dirty || saving}
            title={dirty ? t('arrange.saveFirst', 'Save or cancel first') : undefined}
            className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-lg text-sm"
            aria-label={t('arrange.which', 'Photos to arrange')}
          >
            <option value="">{t('arrange.allPhotos', 'All photos')}</option>
            {categories
              .filter((c) => !usedCategoryIds || usedCategoryIds.has(String(c.id)))
              .map((c) => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
          </select>
          <span className="text-sm text-neutral-500 dark:text-neutral-400">
            {t('arrange.count', '{{count}} photos', { count: photos.length })}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="text-sm text-neutral-500">{t('common.loading', 'Loading…')}</p>
          ) : photos.length === 0 ? (
            <p className="text-sm text-neutral-500">{t('arrange.empty', 'No photos here.')}</p>
          ) : (
            <ol className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2" data-testid="arrange-grid">
              {photos.map((photo, index) => (
                <li
                  key={photo.id}
                  draggable
                  onDragStart={(e) => { setDragIndex(index); e.dataTransfer.effectAllowed = 'move'; }}
                  onDragOver={(e) => { e.preventDefault(); if (overIndex !== index) setOverIndex(index); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null) move(dragIndex, index);
                    setDragIndex(null);
                    setOverIndex(null);
                  }}
                  onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
                  className={`relative group rounded overflow-hidden bg-neutral-100 dark:bg-neutral-700 cursor-move aspect-square ${
                    overIndex === index && dragIndex !== null && dragIndex !== index ? 'ring-2 ring-primary-500' : ''
                  } ${dragIndex === index ? 'opacity-40' : ''}`}
                  data-photo-id={photo.id}
                >
                  {photo.thumbnail_url && (
                    <AdminAuthenticatedImage
                      src={photo.thumbnail_url}
                      alt={photo.original_filename || photo.filename}
                      className="w-full h-full object-cover pointer-events-none"
                      draggable={false}
                    />
                  )}
                  <span className="absolute top-1 left-1 text-xs bg-black/60 text-white rounded px-1">
                    {index + 1}
                  </span>
                  <GripVertical className="absolute top-1 right-1 w-4 h-4 text-white drop-shadow" aria-hidden="true" />
                  <div className="absolute bottom-1 inset-x-1 flex justify-between opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => move(index, index - 1)}
                      disabled={index === 0}
                      className="bg-black/60 text-white rounded p-0.5 disabled:opacity-30"
                      aria-label={t('arrange.earlier', 'Move earlier')}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, index + 1)}
                      disabled={index === photos.length - 1}
                      className="bg-black/60 text-white rounded p-0.5 disabled:opacity-30"
                      aria-label={t('arrange.later', 'Move later')}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-neutral-700">
          <Button variant="outline" size="sm" onClick={close} disabled={saving}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={save} disabled={!dirty || saving} isLoading={saving}>
            {t('arrange.save', 'Save order')}
          </Button>
        </div>
      </div>
    </div>
  );
};
