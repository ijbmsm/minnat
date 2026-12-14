import type { MetadataRoute } from "next";
import { buildSitemapParts } from "@/lib/sitemap-entries";

// 사이트맵은 기본으로 배포 때 한 번만 만들어진다 — 배포가 없으면 새 이슈·사안이 몇 시간씩 빠진다
// (2026-12-14 운영: 11시간 묵은 캐시를 그대로 내줌). 한 시간마다 다시 만든다.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { core, issues } = await buildSitemapParts();
  return [...core, ...issues];
}
