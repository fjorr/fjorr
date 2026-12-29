'use client';

import type { ComponentProps } from 'react';
import CommandLine from '@/components/house/CommandLine';
import { useRouter } from '@/i18n/navigation';

export default function SearchPageClient({
  films,
  initialQuery,
}: {
  films: ComponentProps<typeof CommandLine>['films'];
  initialQuery: string;
}) {
  const router = useRouter();

  return (
    <CommandLine
      films={films}
      initialQuery={initialQuery}
      onPlay={(hit) => {
        if (hit.kind === 'artifact') {
          router.push(`/artifact/${hit.slug}`);
          return;
        }
        router.push(`/film/${hit.slug}`);
      }}
    />
  );
}
