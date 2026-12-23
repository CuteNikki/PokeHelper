/** What's known about something, each with what it is before it. Below each other on phones, where an ID next to its label takes several lines. */
export function Facts({ facts }: { facts: { key: string; label: string; value: React.ReactNode }[] }) {
  return (
    <dl className='grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]'>
      {facts.map(({ key, label, value }) => (
        <div key={key} className='grid sm:col-span-2 sm:grid-cols-subgrid'>
          <dt className='text-muted-foreground'>{label}</dt>
          <dd className='min-w-0 wrap-anywhere'>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
