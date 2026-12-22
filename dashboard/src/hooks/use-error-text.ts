import type { ApiErrorCode } from 'bot/api';
import { useTranslations } from 'next-intl';

/** What went wrong, in words, on the dashboard's pages, which have the texts for all of it. */
export function useErrorText() {
  const t = useTranslations('errors');
  return (error: ApiErrorCode) => t(error);
}
