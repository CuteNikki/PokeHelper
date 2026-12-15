/** A page with only a few words on it, in the middle: logging in, or something that isn't there. */
export function Center({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className='grid min-h-svh place-content-center p-4'>
      <div className='flex w-full max-w-sm flex-col items-center gap-4 text-center text-balance'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
        <img src='/poke-helper.png' alt='' className='size-16 rounded-full' />
        <h1 className='text-xl font-medium'>{title}</h1>
        {children}
      </div>
    </main>
  );
}
