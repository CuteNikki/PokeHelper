import { useId } from 'react';

interface ListSettingProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

/** A setting with a list, which needs all the width, so it's under the text. */
export function ListSetting({ label, hint, children }: ListSettingProps) {
  const id = useId();
  return (
    <div role='group' aria-labelledby={id} className='grid grid-cols-1 gap-2'>
      <div>
        <h3 id={id} className='text-sm font-medium'>
          {label}
        </h3>
        {hint && <p className='text-sm text-muted-foreground'>{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** How wide a page with only settings is. */
export const SETTINGS_PAGE = 'mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8';
