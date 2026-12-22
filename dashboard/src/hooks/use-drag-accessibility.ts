import type { DndContextProps, UniqueIdentifier } from '@dnd-kit/core';
import { useTranslations } from 'next-intl';

/**
 * What screen readers say while a list is sorted, in the page's language and by the places in it, as dnd-kit's own texts are English and
 * read out the IDs.
 */
export function useDragAccessibility(ids: string[]): DndContextProps['accessibility'] {
  const t = useTranslations('common.sorting');
  const placeOf = (id: UniqueIdentifier) => ({ place: ids.indexOf(String(id)) + 1, count: ids.length });
  return {
    screenReaderInstructions: { draggable: t('instructions') },
    announcements: {
      onDragStart: ({ active }) => t('start', placeOf(active.id)),
      onDragOver: ({ over }) => (over ? t('over', placeOf(over.id)) : t('outside')),
      onDragEnd: ({ over }) => (over ? t('end', placeOf(over.id)) : t('cancel')),
      onDragCancel: () => t('cancel'),
    },
  };
}
