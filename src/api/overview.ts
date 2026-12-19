import type { Access } from 'api/access';
import type { OverviewAnswer } from 'api/types';

import { getWaitingCounts } from 'database/overview';

/** What the server's overview shows staff at the top: what's waiting for them. */
export const getOverview = ({ guild }: Access): Promise<OverviewAnswer> => getWaitingCounts(guild.id);
