import { cn } from 'cn';
import { useId } from 'react';

import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';

interface SectionProps {
  title: string;
  /** Text, which can have a link. */
  hint?: React.ReactNode;
  /** A button for the whole section, beside its title. */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Some settings that belong together, under a title. */
export function Section({ title, hint, action, className, children }: SectionProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn('rounded-2xl border p-4 sm:p-6', className)}>
      {/* A long title on a phone has its button under it */}
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <h2 id={id} className='min-w-0 font-heading text-lg font-extrabold wrap-break-word'>
          {title}
        </h2>
        {action}
      </div>
      {hint && <p className='mt-1 text-sm text-muted-foreground'>{hint}</p>}
      <FieldGroup className='mt-5'>{children}</FieldGroup>
    </section>
  );
}

interface SettingProps {
  /** The ID of its control. */
  id?: string;
  /** Text, or text with a picture, like a server's icon. */
  label: React.ReactNode;
  hint?: React.ReactNode;
  /** Whether the control needs room, so it goes under the text where there's little, unlike a switch. */
  wide?: boolean;
  children: React.ReactNode;
}

/** A setting: what it is on the left, its control on the right. */
export function Setting({ id, label, hint, wide = false, children }: SettingProps) {
  return (
    <Field orientation={wide ? 'responsive' : 'horizontal'}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {hint && <FieldDescription>{hint}</FieldDescription>}
      </FieldContent>
      {/* In a box of its own, as the field sets the width of what's right in it */}
      {wide ? <div>{children}</div> : children}
    </Field>
  );
}

/** How wide a setting's select is beside its text. */
export const SELECT_WIDTH = 'w-full @md/field-group:w-52';
