"use client";

import { useApi } from "@/lib/hooks/useApi";

const pickProfile = (payload) => (payload?.success ? payload.profile || null : null);

/** One person's profile (GET /api/crm/people/[cid]/profile), through the shared fetch cache. */
export function usePersonProfile(cid, lang) {
  const { data, loading, error, refresh } = useApi(
    cid ? `/api/crm/people/${encodeURIComponent(cid)}/profile?lang=${lang === "fr" ? "fr" : "en"}` : null,
    { defaultValue: null, transform: pickProfile, deps: [cid, lang] },
  );
  return { profile: data, loading, error, refresh };
}
