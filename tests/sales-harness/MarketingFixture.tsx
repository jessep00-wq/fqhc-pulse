import { useState } from "react";
import { LinkedInPostReview } from "../../src/components/admin/LinkedInPostReview";
import type { LinkedInPost } from "../../src/lib/marketing/linkedinPostModel";
export function MarketingFixture() {
  const [post, setPost] = useState<LinkedInPost>({
    id: "11111111-1111-1111-1111-111111111111",
    topic: "Isolated LinkedIn fixture",
    hook: "Original hook",
    body: "Original body",
    link_url: "https://measurewise.org/readiness",
    hashtags: ["#FQHC"],
    status: "draft",
    revision: 1,
    approved_revision: null,
    publication_state: "idle",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    posted_at: null,
  });
  const [calls, setCalls] = useState(0);
  const update = (values: Partial<LinkedInPost>) =>
    setPost((p) => ({ ...p, ...values, updated_at: new Date().toISOString() }));
  return (
    <div className="mx-auto max-w-4xl p-4">
      <h1>Isolated mocked LinkedIn review</h1>
      <p>Mock publication attempts: {calls}</p>
      <LinkedInPostReview
        key={`${post.id}:${post.updated_at}`}
        post={post}
        safeguardsApplied={true}
        busy={false}
        onReview={async (action, content) => {
          if (action === "edit" && content)
            update({
              ...content,
              status: "draft",
              revision: (post.revision ?? 1) + 1,
              approved_revision: null,
            });
          else if (action === "approve")
            update({ status: "ready", approved_revision: post.revision ?? 1 });
          else update({ status: action === "archive" ? "archived" : "draft" });
        }}
        onPublish={async () => {
          setCalls(calls + 1);
          update({ publication_state: "reconcile" });
          throw new Error("Mocked ambiguous result; reconcile before retry.");
        }}
        onManual={async (url) =>
          update({
            status: "posted",
            publication_state: "manual",
            provider_post_url: url,
            posted_at: new Date().toISOString(),
          })
        }
        onReconcile={async (outcome, url) => {
          if (outcome === "manual_post_exists")
            update({
              status: "posted",
              publication_state: "manual",
              provider_post_url: url,
            });
          else
            update({
              status: "draft",
              revision: (post.revision ?? 1) + 1,
              approved_revision: null,
              publication_state: "idle",
            });
        }}
      />
    </div>
  );
}
