import { getSimilarEvents } from "@/lib/data";
import { rankSimilar } from "@/lib/similar-rank";
import { SimilarCasesContent } from "./similar-cases-section";

interface SimilarCasesLoaderProps {
  eventId: string;
  actor?: string | null;
  stage?: string | null;
}

export async function SimilarCasesLoader({ eventId, actor, stage }: SimilarCasesLoaderProps) {
  const similar = rankSimilar(await getSimilarEvents(eventId), { actor, stage });
  if (similar.length === 0) return null;
  return <SimilarCasesContent cases={similar} />;
}
