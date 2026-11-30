import { z } from "zod";
export const postContentSchema = z
  .object({
    hook: z.string().trim().min(1).max(3000),
    body: z.string().trim().min(1).max(3000),
    link_url: z.union([
      z
        .string()
        .url()
        .refine(
          (value) =>
            /^https?:\/\//.test(value) &&
            !new URL(value).username &&
            !new URL(value).password,
          "Use an http or https link without credentials",
        ),
      z.null(),
    ]),
    hashtags: z.array(z.string().regex(/^#[\p{L}\p{N}_]+$/u)).max(10),
  })
  .strict()
  .superRefine((post, ctx) => {
    if (linkedinText(post).length > 3000)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "LinkedIn posts must be 3000 characters or fewer. Nothing is truncated.",
      });
  });
export type PostContent = {
  hook: string;
  body: string;
  link_url: string | null;
  hashtags: string[];
};
export function linkedinText(post: PostContent) {
  return [
    post.hook,
    "",
    post.body,
    "",
    post.link_url ?? "",
    "",
    post.hashtags.join(" "),
  ]
    .join("\n")
    .trim();
}
export type PublicationState =
  | "idle"
  | "publishing"
  | "reconcile"
  | "verified"
  | "manual"
  | "legacy_unverified";
export type LinkedInPost = PostContent & {
  id: string;
  topic: string;
  status: "draft" | "ready" | "posted" | "archived";
  created_at: string;
  updated_at: string;
  posted_at: string | null;
  revision?: number;
  approved_revision?: number | null;
  publication_state?: PublicationState;
  provider_post_id?: string | null;
  provider_post_url?: string | null;
};
export function canEditPost(post: LinkedInPost) {
  return (
    post.status !== "posted" &&
    !["publishing", "reconcile", "verified", "manual"].includes(
      post.publication_state ?? "idle",
    )
  );
}
