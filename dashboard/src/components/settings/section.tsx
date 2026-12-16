import { useId } from 'react';

import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';

/** Some settings that belong together, under a title. */
export function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className='rounded-2xl border p-4 sm:p-6'>
      <h2 id={id} className='font-heading text-lg font-extrabold'>
        {title}
      </h2>
      {hint && <p className='mt-1 text-sm text-muted-foreground'>{hint}</p>}
      <FieldGroup className='mt-5'>{children}</FieldGroup>
    </section>
  );
}

interface SettingProps {
  /** The ID of its control. */
  id?: string;
  label: string;
  hint?: string;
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
