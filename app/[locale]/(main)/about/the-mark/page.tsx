import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildAlternates } from '@/lib/seo/alternates';
import { marketingShareImages } from '@/lib/seo/og';
import MarkClient from './MarkClient';
import { pageLocale, type LocaleParams } from '@/i18n/page-locale';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await pageLocale(params);
  const t = await getTranslations('AboutMark');
  const title = t('title');
  const description = t('description');
  const { openGraphImages, twitterImages } = marketingShareImages(title, 'the-mark');
  return {
    title,
    description,
    alternates: buildAlternates('/about/the-mark', locale),
    openGraph: {
      title: `${title} | Fjorr`,
      description,
      url: 'https://www.fjorr.com/about/the-mark',
      type: 'website',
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

export default async function AboutMarkPage({ params }: LocaleParams) {
  await pageLocale(params);
  const t = await getTranslations('AboutMark');
  const about = await getTranslations('About');
  return (
    <MarkClient
      backLabel={t('back')}
      logoTitle={about('logoTitle')}
      logoBody={about('logoBody')}
      nameTitle={about('nameTitle')}
      nameBody={about('nameBody')}
    />
  );
}
