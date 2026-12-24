import type { Metadata } from 'next';
import ProjectPage from '../ProjectPage';
import { projectPageMetadata } from '../project-metadata';
import { ANGRY_BIRDS } from '../projects/angry-birds';

export const metadata: Metadata = projectPageMetadata({
  title: 'Angry Birds 3',
  description:
    'Follow Angry Birds 3 on Story Inc — rewards, markets, and the project page.',
  path: '/preview/story-inc/v1',
  image: '/preview/story-inc/trailer-poster.png',
});

/**
 * Legacy v1 URL — same Angry Birds 3 client comp as /angry-birds
 * (shared Rolling Loud / ProjectPage template).
 */
export default function AngryBirdsV1Page() {
  return <ProjectPage data={ANGRY_BIRDS} />;
}
