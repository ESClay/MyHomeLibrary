import { GuidedTour } from "@/components/guided-tour";
import type { TourState } from "@/lib/guides";
import { createClient } from "@/lib/supabase/server";

/** Its own query, not part of getLibraryContext: a missing column must only cost the tour, never the app. */
export async function TourChrome({ userId }: { userId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("tour_state, guides_seen").eq("id", userId).maybeSingle();
  if (error || !data) return null;
  return <GuidedTour state={data.tour_state as TourState} seen={data.guides_seen as string[]} />;
}
