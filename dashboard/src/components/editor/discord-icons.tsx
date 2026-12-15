/** Discord's own icons, the same as in the site's messages (src/scripts/preview in the bot's folder). */

/** The tag beside an app's name, with its check mark. */
export function AppTag() {
  return (
    <span className='app-tag'>
      <svg viewBox='0 0 24 24' aria-hidden>
        <path
          fill='#fff'
          fillRule='evenodd'
          d='M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z'
          clipRule='evenodd'
        />
      </svg>
      <span>App</span>
    </span>
  );
}

/** What a link button has after its label. */
export function ExternalIcon() {
  return (
    <svg className='external' viewBox='0 0 24 24' aria-hidden>
      <path fill='currentColor' d='M15 2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 1 1-2 0V4.41l-4.3 4.3a1 1 0 1 1-1.4-1.42L19.58 3H16a1 1 0 0 1-1-1Z' />
      <path
        fill='currentColor'
        d='M5 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6a1 1 0 1 0-2 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6a1 1 0 1 0 0-2H5Z'
      />
    </svg>
  );
}
