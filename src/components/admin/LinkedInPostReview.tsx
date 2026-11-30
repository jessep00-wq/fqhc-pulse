import { useState } from "react";
import { Copy, Pencil, Save, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  linkedinText,
  postContentSchema,
  canEditPost,
  type LinkedInPost,
  type PostContent,
} from "@/lib/marketing/linkedinPostModel";

export function LinkedInPostReview({
  post,
  safeguardsApplied,
  busy,
  onReview,
  onPublish,
  onManual,
  onReconcile,
}: {
  post: LinkedInPost;
  safeguardsApplied: boolean;
  busy: boolean;
  onReview: (
    action: "edit" | "approve" | "archive" | "restore",
    content?: PostContent,
  ) => Promise<void>;
  onPublish: () => Promise<void>;
  onManual: (url: string | null) => Promise<void>;
  onReconcile: (
    outcome: "manual_post_exists" | "confirmed_absent",
    url: string | null,
  ) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [hook, setHook] = useState(post.hook);
  const [body, setBody] = useState(post.body);
  const [link, setLink] = useState(post.link_url ?? "");
  const [tags, setTags] = useState(post.hashtags.join(" "));
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const content = {
    hook,
    body,
    link_url: link.trim() || null,
    hashtags: tags.trim() ? tags.trim().split(/\s+/) : [],
  };
  const changed =
    JSON.stringify(content) !==
    JSON.stringify({
      hook: post.hook,
      body: post.body,
      link_url: post.link_url,
      hashtags: post.hashtags,
    });
  const text = linkedinText(editing ? content : post);
  const safe = safeguardsApplied && !busy;
  const action = async (fn: () => Promise<void>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action unavailable.");
    }
  };
  const save = () =>
    action(async () => {
      const parsed = postContentSchema.safeParse(content);
      if (!parsed.success)
        throw new Error(
          parsed.error.issues.map((issue) => issue.message).join("; "),
        );
      await onReview("edit", parsed.data);
      setEditing(false);
    });
  const reconcile =
    post.publication_state === "reconcile" ||
    post.publication_state === "publishing";
  return (
    <article className="space-y-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{post.topic}</h2>
        <p className="text-xs text-muted-foreground">
          Revision {post.revision ?? "unavailable"} ·{" "}
          {post.publication_state ?? "legacy, unverified"}
        </p>
      </div>
      {editing ? (
        <div className="space-y-3">
          <Label htmlFor={`hook-${post.id}`}>Hook</Label>
          <Textarea
            id={`hook-${post.id}`}
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            rows={2}
          />
          <Label htmlFor={`body-${post.id}`}>Body</Label>
          <Textarea
            id={`body-${post.id}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={7}
          />
          <Label htmlFor={`link-${post.id}`}>Link</Label>
          <Input
            id={`link-${post.id}`}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <Label htmlFor={`tags-${post.id}`}>Hashtags</Label>
          <Input
            id={`tags-${post.id}`}
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        </div>
      ) : (
        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {text}
        </div>
      )}
      <p
        className={`text-xs ${text.length > 3000 ? "text-destructive" : "text-muted-foreground"}`}
      >
        {text.length} / 3000 characters
      </p>
      {post.status === "posted" && (
        <p className="text-xs text-muted-foreground">
          {post.publication_state === "verified"
            ? "Provider receipt verified"
            : post.publication_state === "manual"
              ? "Founder-reported manual publication, not API verification"
              : "Legacy posting record, not verified publication"}
          {post.provider_post_id ? ` · ${post.provider_post_id}` : ""}
        </p>
      )}
      {post.provider_post_url &&
        /^https:\/\/www\.linkedin\.com\//.test(post.provider_post_url) && (
          <a
            className="text-sm text-primary underline"
            href={post.provider_post_url}
            target="_blank"
            rel="noreferrer"
          >
            Open recorded LinkedIn post
          </a>
        )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void action(async () => {
              await navigator.clipboard.writeText(text);
            })
          }
        >
          <Copy className="mr-1 h-4 w-4" /> Copy
        </Button>
        {canEditPost(post) && !editing && (
          <Button
            size="sm"
            variant="outline"
            disabled={!safe}
            onClick={() => setEditing(true)}
          >
            <Pencil className="mr-1 h-4 w-4" /> Edit
          </Button>
        )}
        {editing && (
          <>
            <Button
              size="sm"
              disabled={!safe || !changed || text.length > 3000}
              onClick={() => void save()}
            >
              <Save className="mr-1 h-4 w-4" /> Save draft
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </>
        )}
        {post.status === "draft" && !editing && (
          <Button
            size="sm"
            disabled={!safe || text.length > 3000}
            onClick={() => void action(() => onReview("approve"))}
          >
            Approve revision
          </Button>
        )}
        {post.status === "ready" && !editing && !reconcile && (
          <>
            <Button
              size="sm"
              disabled={!safe}
              onClick={() => {
                if (
                  window.confirm(
                    `Publish approved revision ${post.revision} publicly to your LinkedIn profile?`,
                  )
                )
                  void action(onPublish);
              }}
            >
              <Send className="mr-1 h-4 w-4" /> Publish to LinkedIn
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!safe}
              onClick={() => {
                if (
                  window.confirm(
                    "Confirm you already posted this exact approved revision manually on LinkedIn.",
                  )
                )
                  void action(() => onManual(receipt.trim() || null));
              }}
            >
              Record manual post
            </Button>
          </>
        )}
        {canEditPost(post) && !editing && (
          <Button
            size="sm"
            variant="ghost"
            disabled={!safe}
            onClick={() =>
              void action(() =>
                onReview(post.status === "archived" ? "restore" : "archive"),
              )
            }
          >
            {post.status === "archived" ? "Restore" : "Archive"}
          </Button>
        )}
      </div>
      {(post.status === "ready" || reconcile) && (
        <div className="space-y-2">
          <Label htmlFor={`receipt-${post.id}`}>
            Actual LinkedIn post URL, if manually recorded
          </Label>
          <Input
            id={`receipt-${post.id}`}
            value={receipt}
            onChange={(e) => setReceipt(e.target.value)}
          />
        </div>
      )}
      {reconcile && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-sm">
            Publication requires reconciliation. Check your LinkedIn profile; no
            automatic repost.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!safe || !receipt.trim()}
              onClick={() => {
                if (
                  window.confirm(
                    "Confirm the actual post exists at this URL. This is a manual report, not API verification.",
                  )
                )
                  void action(() =>
                    onReconcile("manual_post_exists", receipt.trim()),
                  );
              }}
            >
              Record existing post
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!safe}
              onClick={() => {
                if (
                  window.confirm(
                    "Confirm you checked LinkedIn and this post is absent. A new revision will require approval; nothing will be reposted now.",
                  )
                )
                  void action(() => onReconcile("confirmed_absent", null));
              }}
            >
              Confirm absent
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
