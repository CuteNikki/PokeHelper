'use client';

import { useFormatter } from 'next-intl';

import { statusFormat } from '@/lib/status-format';

/** How the status page writes uptime and durations, in the page's language. */
export const useStatusFormat = () => statusFormat(useFormatter());
