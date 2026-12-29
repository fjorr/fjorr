import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildAlternates } from '@/lib/seo/alternates';
import { marketingShareImages } from '@/lib/seo/og';
import AboutClient, { type AboutCopy } from './AboutClient';
import { pageLocale, type LocaleParams } from '@/i18n/page-locale';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await pageLocale(params);
  const t = await getTranslations('Meta');
  const title = t('aboutTitle');
  const description = t('aboutDescription');
  const { openGraphImages, twitterImages } = marketingShareImages(title, 'about');
  return {
    title,
    description,
    alternates: buildAlternates('/about', locale),
    openGraph: {
      title: `${title} | Fjorr`,
      description,
      url: 'https://www.fjorr.com/about',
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

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: 'About Fjorr',
  description:
    "We're building a myth engine. The world's greatest stories as short films. Under 20 minutes, always. Free for anyone in the world. Fjorr.",
  publisher: {
    '@type': 'Organization',
    name: 'Fjorr',
    url: 'https://www.fjorr.com',
  },
};

const MARK_IMAGE =
  'https://media.fjorr.com/app-assets/animation/mark/fjorr-mark-2d3d-01.avif';

/** One manifesto line = one slide (keeps “Fjorr. The myth engine.” together). */
function buildManifestoBeats(manifesto: string): { text: string }[] {
  return manifesto
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text) => ({ text }));
}

export default async function AboutPage({ params }: LocaleParams) {
  await pageLocale(params);
  const t = await getTranslations('About');
  const meta = await getTranslations('Meta');
  const copy: AboutCopy = {
    manifestoBeats: buildManifestoBeats(t('manifesto')),
    scrollLabel: t('scrollCue'),
    deckHintLead: t('deckHintLead'),
    deckHint: t('deckHint'),
    readAsParagraph: t('readAsParagraph'),
    readAsSentences: t('readAsSentences'),
    posterRead: t('posterRead'),
    contactHeadlineLines: [t('partnershipsHeadline')],
    contactBlurb: t('contactBlurb'),
    posters: [
      {
        href: '/about/100-years-of-failure',
        title: t('posterEssayTitle'),
        titleLines: t('posterEssayTitle').split('\n'),
        tagline: t('posterEssayTagline'),
        image: null,
        video: '/about/fjorr-le-voyage-dans-la-lune-bg.mp4',
      },
      {
        href: '/about/the-mark',
        title: t('markLink'),
        tagline: t('posterMarkTagline'),
        image: MARK_IMAGE,
        imageFit: 'contain',
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h1 className="sr-only">{meta('aboutTitle')}</h1>
      <AboutClient copy={copy} />
    </>
  );
}
