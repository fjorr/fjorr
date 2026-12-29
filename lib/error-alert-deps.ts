import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';
import type { AlertDeps } from '@/lib/error-alert';

export const alertDeps = (): AlertDeps => ({
  db: createServiceClient,
  token: process.env.POSTMARK_SERVER_TOKEN,
  mode: process.env.EMAIL_SENDING,
});
