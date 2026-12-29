import type { Instrumentation } from 'next';

/** Next calls this for every error the server didn't handle. Only the live site sends email about it. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.VERCEL_ENV !== 'production') return;
  const { alertDeps } = await import('@/lib/error-alert-deps');
  const { alertProblem } = await import('@/lib/error-alert');
  const known = error instanceof Error ? (error as Error & { digest?: string }) : null;
  await alertProblem(alertDeps(), {
    kind: 'server',
    message: known ? `${known.name}: ${known.message}` : String(error),
    digest: known?.digest,
    path: request.path,
    route: context.routePath,
  });
};
