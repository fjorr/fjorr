'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { visitUrl } from '@/lib/visit-url';

const clean = (event: BeforeSendEvent) => ({ ...event, url: visitUrl(event.url) });

/**
 * Counts visits with Vercel Web Analytics: no cookies, nothing followed from day to day.
 * The addresses are spelled out because proxy.ts has to let exactly these through.
 */
export default function VisitorAnalytics() {
  return (
    <Analytics
      beforeSend={clean}
      scriptSrc="/_vercel/insights/script.js"
      endpoint="/_vercel/insights"
      viewEndpoint="/_vercel/insights/view"
      eventEndpoint="/_vercel/insights/event"
      sessionEndpoint="/_vercel/insights/session"
    />
  );
}
