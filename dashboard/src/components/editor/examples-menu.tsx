import { LayoutTemplate } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface ExamplesMenuProps<T> {
  examples: T[];
  onPick: (example: T) => void;
}

/** The button with what can be started from, each with what it's like, for a message or for a line of one. */
export function ExamplesMenu<T extends { name: string; description: string }>({ examples, onPick }: ExamplesMenuProps<T>) {
  const t = useTranslations('editor');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='outline' className='shrink-0'>
          <LayoutTemplate />
          {t('examples')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-64'>
        {examples.map((example) => (
          <DropdownMenuItem key={example.name} className='flex-col items-start gap-0' onSelect={() => onPick(example)}>
            {example.name}
            <span className='text-xs text-muted-foreground'>{example.description}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
