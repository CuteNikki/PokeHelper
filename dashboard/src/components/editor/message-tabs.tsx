'use client';

import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface MessageTabsProps<Kind extends string> {
  kinds: readonly Kind[];
  labelOf: (kind: Kind) => string;
  kind: Kind;
  /** None while the page loads. */
  onChange?: (kind: Kind) => void;
  /** Something about all of them, above the tabs. */
  notice?: React.ReactNode;
  children: (kind: Kind) => React.ReactNode;
}

/** A page with several messages, each behind a tab. */
export function MessageTabs<Kind extends string>({ kinds, labelOf, kind, onChange, notice, children }: MessageTabsProps<Kind>) {
  return (
    <Tabs value={kind} onValueChange={(value) => onChange?.(value as Kind)} className={`gap-6 ${PREVIEW_PAGE}`}>
      {notice}
      <TabsList>
        {kinds.map((entry) => (
          <TabsTrigger key={entry} value={entry} className='px-1 max-sm:text-xs sm:px-4'>
            {labelOf(entry)}
          </TabsTrigger>
        ))}
      </TabsList>
      {kinds.map((entry) => (
        <TabsContent key={entry} value={entry}>
          {children(entry)}
        </TabsContent>
      ))}
    </Tabs>
  );
}
