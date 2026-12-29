import { searchDescription } from '@/lib/seo/description';
import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ArtifactExhibit from '@/components/ArtifactExhibit';
import type { Metadata } from 'next';
import { absoluteLocalizedUrl, buildAlternates } from '@/lib/seo/alternates';
import { resolveSocialOgImage } from '@/lib/og';
import {
  artifactDateLabel,
  getArtifactColorTokens,
  getArtifactMetadata,
  getArtifactPageData,
  getArtifactSlugs,
  getMoreArtifacts,
  normalizeArtifactSources,
} from '@/lib/content/artifact';
import { getTranslations } from 'next-intl/server';
import type { AppLocale } from '@/i18n/config';
import { pageLocale } from '@/i18n/page-locale';

/** Must be a literal — Next.js cannot analyze imported revalidate values. */
export const revalidate = 300;
export const dynamicParams = true;

interface ArtifactPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateStaticParams() {
  try {
    const slugs = await getArtifactSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: ArtifactPageProps): Promise<Metadata> {
  const { slug: urlSlug } = await params;
  const locale = await pageLocale(params);
  const t = await getTranslations({ locale, namespace: 'Artifact' });
  const artifact = await getArtifactMetadata(urlSlug, locale);
  if (!artifact) return { title: t('notFound') };
  const titleText = artifact.name;
  const descriptionText = artifact.teaser || t('exploreMeta');
  const path = `/artifact/${artifact.slug}`;
  const canonical = absoluteLocalizedUrl(locale, path);
  const ogImageUrl = await resolveSocialOgImage(artifact.blok_ogrf);
  return {
    title: titleText,
    description: searchDescription(artifact.teaser, artifact.description) || descriptionText,
    alternates: buildAlternates(path, locale),
    openGraph: {
      title: `${titleText} | Fjorr`,
      description: descriptionText,
      url: canonical,
      siteName: 'Fjorr',
      type: 'article',
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: `Archive preview for ${artifact.name}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${titleText} | Fjorr`,
      description: descriptionText,
      images: [ogImageUrl],
    },
  };
}

export default async function DynamicArtifactPage({ params }: ArtifactPageProps) {
  const { slug } = await params;
  const locale = await pageLocale(params);
  const colorTokens = await getArtifactColorTokens(slug);

  const customBg = colorTokens?.primary_color || '#0B0B0C';
  const isDarkBg = colorTokens?.is_dark_bg ?? true;

  const textClass = isDarkBg ? 'text-white' : 'text-black';

  return (
    <div
      style={{
        backgroundColor: customBg,
        ['--page-bg-color' as string]: customBg,
      }}
      className={`flex min-h-dvh w-full flex-col transition-colors duration-500 ease-out ${textClass}`}
    >
      <Navbar variant={isDarkBg ? 'light' : 'dark'} />

      <ArtifactContent
        urlSlug={slug}
        locale={locale}
        customBg={customBg}
        isDarkBg={isDarkBg}
      />
    </div>
  );
}

async function ArtifactContent({
  urlSlug,
  locale,
  customBg,
  isDarkBg,
}: {
  urlSlug: string;
  locale: AppLocale;
  customBg: string;
  isDarkBg: boolean;
}) {
  const [pageData, moreArtifacts] = await Promise.all([
    getArtifactPageData(urlSlug, locale),
    getMoreArtifacts(urlSlug, locale),
  ]);
  if (!pageData) notFound();

  const { artifact, creatorName } = pageData;
  const shareImage = await resolveSocialOgImage(artifact.blok_ogrf);
  const dateLabel = artifactDateLabel(artifact);
  const filmConnections = artifact.film || [];
  const quoteAttribution =
    typeof artifact.quote_attribution === 'string'
      ? artifact.quote_attribution.trim() || null
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CreativeWork',
            name: artifact.name,
            description: artifact.description || artifact.teaser,
            image: shareImage,
            dateCreated: artifact.release_date,
            creator: { '@type': 'Person', name: creatorName || 'Fjorr Contributor' },
            publisher: { '@type': 'Organization', name: 'Fjorr' },
          }),
        }}
      />
      <ArtifactExhibit
        name={artifact.name || urlSlug.replace(/-/g, ' ')}
        label={artifact.label}
        creatorName={creatorName}
        dateLabel={dateLabel}
        description={artifact.description || artifact.teaser}
        quote={artifact.quote}
        quoteAttribution={quoteAttribution}
        sources={normalizeArtifactSources(artifact.sources)}
        filmConnections={filmConnections}
        linkCta={artifact.link_cta}
        link={artifact.link}
        heroTall={artifact.hero_tall || null}
        heroClsx={artifact.hero_clsx || null}
        isDarkBg={isDarkBg}
        customBg={customBg}
        moreArtifacts={moreArtifacts}
      />
    </>
  );
}
