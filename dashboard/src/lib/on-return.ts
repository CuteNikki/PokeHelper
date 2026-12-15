/** Run something once someone comes back to this tab, like from adding the bot in another one. */
export function onReturn(run: () => void) {
  const check = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', check);
    run();
  };
  document.addEventListener('visibilitychange', check);
}
