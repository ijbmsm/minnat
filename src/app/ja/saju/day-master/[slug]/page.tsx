import { notFound } from "next/navigation";
import { IntlDayMasterPage, dayMasterMetadata } from "@/components/intl-saju/intl-pages";
import { SLUG_STEM, STEM_SLUG } from "@/lib/saju/intl/names";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(STEM_SLUG).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const stem = SLUG_STEM[(await params).slug];
  return stem ? dayMasterMetadata("ja", stem) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const stem = SLUG_STEM[(await params).slug];
  if (!stem) notFound();
  return <IntlDayMasterPage lang="ja" stem={stem} />;
}
