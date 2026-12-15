"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { beacon } from "@/lib/analytics";

/** 경로가 바뀔 때마다 page_view 하나. 같은 경로 재렌더는 세지 않는다. */
export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    beacon("page_view");
  }, [pathname]);
  return null;
}
