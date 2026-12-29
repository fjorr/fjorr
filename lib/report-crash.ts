/** Tell the server a page crashed here. Errors with a digest came from the server, which already knows. */
export function reportCrash(error: unknown) {
  if (process.env.NODE_ENV !== 'production') return;
  if (error && typeof error === 'object' && 'digest' in error && error.digest) return;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  fetch('/api/crash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: message.slice(0, 500), path: window.location.pathname }),
    keepalive: true,
  }).catch(() => {});
}
