import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildAlternates } from '@/lib/seo/alternates';
import { marketingShareImages } from '@/lib/seo/og';
import { ESSAY_FAILURE_DEK, essayFailureBody } from '@/lib/content/essay-failure';
import EssayClient from './EssayClient';
import { pageLocale, type LocaleParams } from '@/i18n/page-locale';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await pageLocale(params);
  const t = await getTranslations('EssayFailure');
  const title = t('title');
  const description = t('description');
  const { openGraphImages, twitterImages } = marketingShareImages(title, 'essay');
  return {
    title,
    description,
    alternates: buildAlternates('/about/100-years-of-failure', locale),
    openGraph: {
      title: `${title} | Fjorr`,
      description,
      url: 'https://www.fjorr.com/about/100-years-of-failure',
      type: 'article',
      images: openGraphImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Fjorr`,
      description,
      images: twitterImages,
    },
  };
}

export default async function EssayFailurePage({ params }: LocaleParams) {
  const locale = await pageLocale(params);
  const t = await getTranslations('EssayFailure');
  return (
    <EssayClient
      title={t('title')}
      lead={t('lead') || ESSAY_FAILURE_DEK}
      backLabel={t('back')}
      exploreLabel={t('exploreFjorr')}
      body={essayFailureBody(locale)}
    />
  );
}
