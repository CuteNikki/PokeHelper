import { useRef } from 'react';

/**
 * Where the focus goes when a popup that puts something into a text closes: after a pick it stays in the text, where the pick put it, and
 * closed without one it goes back to the button that opened it.
 */
export function useFocusAfterPick() {
  const isPicked = useRef(false);
  return {
    /** Tell that something was picked, before the popup closes. */
    onPicked: () => {
      isPicked.current = true;
    },
    onCloseAutoFocus: (event: Event) => {
      if (isPicked.current) event.preventDefault();
      isPicked.current = false;
    },
  };
}
