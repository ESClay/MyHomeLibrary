"use server";

import { z } from "zod";
import { GUIDE_IDS } from "@/lib/guides";
import { requireUser } from "@/lib/library";
import { createClient } from "@/lib/supabase/server";

const Input = z.object({
  tour: z.boolean(),
  guides: z.array(z.string().refine((id) => GUIDE_IDS.includes(id))),
});

/** Remembers that the person finished or dismissed the walkthrough, and which feature guides they have seen. */
export async function saveTourProgress(input: z.input<typeof Input>): Promise<{ ok: boolean }> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { tour, guides } = parsed.data;
  const { id } = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("tour_state, guides_seen").eq("id", id).maybeSingle();
  if (error || !data) return { ok: false };
  // A new account has just been shown the whole app, so no feature in it is news.
  const fromTour = tour && data.tour_state === "pending" ? GUIDE_IDS : [];
  const { error: saveError } = await supabase
    .from("profiles")
    .update({ guides_seen: [...new Set([...(data.guides_seen as string[]), ...guides, ...fromTour])], ...(tour ? { tour_state: "done" } : {}) })
    .eq("id", id);
  return { ok: !saveError };
}
