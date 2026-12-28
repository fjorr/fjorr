'use server';

import { headers } from 'next/headers';
import { after } from 'next/server';
import { emailNewsletterWelcome, rejoinNewsletter } from '@/lib/email';
import { createServiceClient } from '@/lib/supabase/service';
import {
  allowRate,
  clientIp,
  isAllowedSiteOrigin,
  isDisposableEmail,
  newsletterIdentity,
} from '@/lib/abuse-guard';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type FormState = {
  status: 'idle' | 'success' | 'error';
  /** Message key under Footer.*, or empty when idle */
  message: string;
};

export async function subscribeToNewsletter(
  prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const botTrap = formData.get('website_source_confirm');
  if (botTrap && botTrap.toString().length > 0) {
    return { status: 'success', message: 'welcome' };
  }

  const email = formData.get('email')?.toString().trim();

  if (!email) {
    return { status: 'error', message: 'emailRequired' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { status: 'error', message: 'emailInvalid' };
  }
  if (isDisposableEmail(email)) {
    return { status: 'error', message: 'emailInvalid' };
  }

  const headerList = await headers();
  if (!isAllowedSiteOrigin(headerList.get('origin'))) {
    return { status: 'error', message: 'somethingWrong' };
  }

  const ip = clientIp((name) => headerList.get(name));
  const identity = newsletterIdentity(email);
  if (
    !allowRate(`newsletter:ip:${ip}`, 5, HOUR) ||
    !allowRate(`newsletter:email:${identity}`, 3, DAY)
  ) {
    return { status: 'error', message: 'somethingWrong' };
  }

  try {
    const supabase = createServiceClient();

    // Only the server writes to the list. The table's unique email catches repeats.
    const { error: insertError } = await supabase.from('intel_list').insert([
      {
        email: identity,
        source: 'footer',
        status: 'subscribed',
      },
    ]);

    // Already on the list: the same answer, so nobody can check who subscribes.
    if (insertError && insertError.code !== '23505') {
      console.error('Supabase Insertion Rejection Error Details:', insertError.message);
      return { status: 'error', message: 'somethingWrong' };
    }

    after(() => (insertError ? rejoinNewsletter(identity) : emailNewsletterWelcome(identity)));

    return { status: 'success', message: 'welcome' };
  } catch (error) {
    console.error('Newsletter mutation error catch block:', error);
    return { status: 'error', message: 'somethingWrong' };
  }
}
