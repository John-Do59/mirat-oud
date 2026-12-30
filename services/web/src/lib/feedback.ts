import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  FeedbackAggregateCount,
  FeedbackReasonTag,
  FeedbackType,
  UserFeedbackVote,
} from "@/lib/types";

/**
 * Computes optimistic aggregate counter adjustments when a user casts, changes,
 * or clears a recommendation vote (+1 / -1 / null).
 */
export function applyOptimisticVoteDelta(
  prevAgg: FeedbackAggregateCount | null | undefined,
  prevVote: UserFeedbackVote | null | undefined,
  nextVote: 1 | -1 | null
): FeedbackAggregateCount {
  const base = prevAgg ?? { up_votes: 0, down_votes: 0 };
  const upDelta = (nextVote === 1 ? 1 : 0) - (prevVote?.vote === 1 ? 1 : 0);
  const downDelta = (nextVote === -1 ? 1 : 0) - (prevVote?.vote === -1 ? 1 : 0);
  return {
    up_votes: Math.max(0, base.up_votes + upDelta),
    down_votes: Math.max(0, base.down_votes + downDelta),
  };
}

/**
 * Fetches anonymous public feedback aggregates for a reference perfume
 * (zero PII / works for all visitors). Degrades silently before migration 005.
 */
export async function fetchFeedbackAggregatesForReference(
  feedbackType: FeedbackType,
  referencePerfumeId: string,
  targetPerfumeId?: string
): Promise<Record<string, FeedbackAggregateCount>> {
  if (!isSupabaseConfigured()) return {};
  try {
    const supabase = createClient();
    let query = supabase
      .from("recommendation_feedback_aggregates")
      .select("target_perfume_id, up_votes, down_votes")
      .eq("feedback_type", feedbackType)
      .eq("reference_perfume_id", referencePerfumeId);
    if (targetPerfumeId) {
      query = query.eq("target_perfume_id", targetPerfumeId);
    }
    const res = await query;
    if (res.error || !res.data) return {};
    const out: Record<string, FeedbackAggregateCount> = {};
    for (const row of res.data) {
      out[String(row.target_perfume_id)] = {
        up_votes: Number(row.up_votes ?? 0),
        down_votes: Number(row.down_votes ?? 0),
      };
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Fetches the authenticated user's own votes for a reference perfume (strict RLS).
 */
export async function fetchUserFeedbackForReference(
  userId: string,
  feedbackType: FeedbackType,
  referencePerfumeId: string,
  targetPerfumeId?: string
): Promise<Record<string, UserFeedbackVote>> {
  if (!isSupabaseConfigured()) return {};
  try {
    const supabase = createClient();
    let query = supabase
      .from("recommendation_feedback")
      .select("target_perfume_id, vote, reason_tag")
      .eq("user_id", userId)
      .eq("feedback_type", feedbackType)
      .eq("reference_perfume_id", referencePerfumeId);
    if (targetPerfumeId) {
      query = query.eq("target_perfume_id", targetPerfumeId);
    }
    const res = await query;
    if (res.error || !res.data) return {};
    const out: Record<string, UserFeedbackVote> = {};
    for (const row of res.data) {
      if (row.vote === 1 || row.vote === -1) {
        out[String(row.target_perfume_id)] = {
          vote: row.vote,
          reason_tag: (row.reason_tag as FeedbackReasonTag | null) ?? null,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Persists or clears a user's vote in `public.recommendation_feedback` (RLS-enforced).
 * Returns `true` on success, `false` on failure (so caller can revert optimistic state).
 */
export async function persistRecommendationVote(params: {
  userId: string;
  feedbackType: FeedbackType;
  referencePerfumeId: string;
  targetPerfumeId: string;
  vote: 1 | -1 | null;
  reasonTag?: FeedbackReasonTag | null;
}): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const supabase = createClient();
    const { error } =
      params.vote === null
        ? await supabase
            .from("recommendation_feedback")
            .delete()
            .eq("user_id", params.userId)
            .eq("feedback_type", params.feedbackType)
            .eq("reference_perfume_id", params.referencePerfumeId)
            .eq("target_perfume_id", params.targetPerfumeId)
        : await supabase.from("recommendation_feedback").upsert(
            {
              user_id: params.userId,
              feedback_type: params.feedbackType,
              reference_perfume_id: params.referencePerfumeId,
              target_perfume_id: params.targetPerfumeId,
              vote: params.vote,
              reason_tag: params.reasonTag ?? null,
            },
            {
              onConflict:
                "user_id,feedback_type,reference_perfume_id,target_perfume_id",
            }
          );
    return !error;
  } catch {
    return false;
  }
}
