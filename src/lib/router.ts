import { useSyncExternalStore } from 'react';

export const currentPath = () => window.location.hash.slice(1) || '/';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export const usePath = () => useSyncExternalStore(subscribe, currentPath);

/** Opens a screen in place of the current one, so Back skips the current one. */
export function replacePath(path: string) {
  window.location.replace(`#${path}`);
}

/** Goes back a screen, or to `fallback` if the app was opened on this one. */
export function goBack(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else replacePath(fallback);
}
