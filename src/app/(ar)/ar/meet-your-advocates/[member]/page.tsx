import type { Metadata } from 'next';
import { getTeamProfileSlugs } from '@/lib/content';
import { TeamProfile, teamProfileMetadata } from '@/components/team/TeamProfile';

/**
 * Arabic team profiles. Only members with a Arabic bio are built; the rest
 * have no page in this language (see TeamProfile).
 */
export const revalidate = 300;

export async function generateStaticParams() {
  return (await getTeamProfileSlugs('ar')).map((member) => ({ member }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ member: string }>;
}): Promise<Metadata> {
  return teamProfileMetadata((await params).member, 'ar');
}

export default async function ArabicTeamProfilePage({ params }: { params: Promise<{ member: string }> }) {
  return <TeamProfile slug={(await params).member} locale="ar" />;
}
