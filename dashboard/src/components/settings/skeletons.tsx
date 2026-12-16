import { SELECT_WIDTH } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';

/** What the controls of settings look like while the settings load, in their real sizes. */

export const SwitchSkeleton = () => <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />;

export const SelectSkeleton = () => <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;

/** The button that adds to a list that's empty. */
export const PickerSkeleton = () => <Skeleton className='h-7 w-28 rounded-lg' />;
