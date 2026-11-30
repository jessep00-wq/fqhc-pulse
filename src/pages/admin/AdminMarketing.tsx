import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Megaphone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  generateLinkedInPosts,
  getMarketingPosts,
  publishLinkedInPost,
  reviewMarketingPost,
  recordManualLinkedInPost,
  reconcileLinkedInPost,
  TOPICS,
} from "@/lib/marketing/linkedinAgent.functions";
import { OutreachGenerator } from "@/components/admin/OutreachGenerator";
import { LinkedInPostReview } from "@/components/admin/LinkedInPostReview";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LinkedInPost } from "@/lib/marketing/linkedinPostModel";

export default function AdminMarketing() {
  const qc = useQueryClient();
  const generate = useServerFn(generateLinkedInPosts);
  const read = useServerFn(getMarketingPosts);
  const review = useServerFn(reviewMarketingPost);
  const publish = useServerFn(publishLinkedInPost);
  const manual = useServerFn(recordManualLinkedInPost);
  const reconcile = useServerFn(reconcileLinkedInPost);
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("draft");
  const query = useQuery({
    queryKey: ["marketing_posts"],
    queryFn: () => read(),
    retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["marketing_posts"] });
  const posts = query.isError ? undefined : query.data?.posts;
  const safe = query.data?.safeguardsApplied === true;
  const mutate = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      await refresh();
      setBusy(false);
    }
  };
  const run = async () => {
    setBusy(true);
    try {
      const result = await generate({ data: { topic, count: 3, notes } });
      if (!result.ok) throw new Error(result.error);
      toast.success(`${result.created} drafts saved`);
      setTab("draft");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Drafting unavailable.");
    } finally {
      setBusy(false);
    }
  };
  const shown = posts?.filter((post) =>
    tab === "reconcile"
      ? ["reconcile", "publishing"].includes(post.publication_state ?? "")
      : post.status === tab &&
        !["reconcile", "publishing"].includes(post.publication_state ?? ""),
  );
  const revision = (post: LinkedInPost) => {
    if (!post.revision) throw new Error("Durable revision unavailable.");
    return post.revision;
  };
  return (
    <div className="max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Megaphone className="h-6 w-6 text-primary" /> LinkedIn Content Agent
        </h1>
      </header>
      {query.isPending && <p role="status">Loading approval queue...</p>}
      {query.isError && (
        <div role="alert">
          <p>Marketing source unavailable. Counts are not zero.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {query.data && !safe && (
        <p role="alert" className="text-sm text-destructive">
          Durable LinkedIn safeguards await a reviewed database change. Read and
          Copy work. Saved edits, approvals and publishing are blocked.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Performance metrics unavailable. Source: LinkedIn analytics
        permissions/API not verified. {query.data?.performance.checkedAt}
      </p>
      {posts && (
        <div className="grid grid-cols-3 gap-3 border-y border-border py-4">
          {[
            ["Drafts", posts.filter((p) => p.status === "draft").length],
            ["Ready", posts.filter((p) => p.status === "ready").length],
            [
              "Verified publications",
              posts.filter((p) => p.publication_state === "verified").length,
            ],
          ].map(([label, count]) => (
            <div key={label}>
              <p className="text-xl font-semibold">{count}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}
      <section className="space-y-3 border-b border-border pb-5">
        <h2 className="font-semibold">Generate drafts</h2>
        <Select value={topic} onValueChange={setTopic}>
          <SelectTrigger className="max-w-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TOPICS.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Textarea
          aria-label="Draft direction"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
        />
        <Button onClick={() => void run()} disabled={busy}>
          {busy ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}{" "}
          Generate 3 drafts
        </Button>
      </section>
      <OutreachGenerator />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="draft">Drafts</TabsTrigger>
          <TabsTrigger value="ready">Ready</TabsTrigger>
          <TabsTrigger value="reconcile">Reconcile</TabsTrigger>
          <TabsTrigger value="posted">Posted</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
      </Tabs>
      {shown?.length === 0 && (
        <p className="text-sm text-muted-foreground">No posts in this queue.</p>
      )}
      {shown?.map((post) => (
        <LinkedInPostReview
          key={`${post.id}:${post.updated_at}`}
          post={post}
          safeguardsApplied={safe}
          busy={busy}
          onReview={(action, content) =>
            mutate(() =>
              review({
                data: {
                  id: post.id,
                  revision: revision(post),
                  action,
                  ...(content ? { content } : {}),
                },
              }),
            )
          }
          onPublish={() =>
            mutate(async () => {
              const result = await publish({
                data: { id: post.id, revision: revision(post), confirm: true },
              });
              if (!result.ok) throw new Error(result.error);
              toast.success("LinkedIn publication receipt saved");
            })
          }
          onManual={(url) =>
            mutate(() =>
              manual({
                data: {
                  id: post.id,
                  revision: revision(post),
                  confirm: true,
                  url,
                },
              }),
            )
          }
          onReconcile={(outcome, url) =>
            mutate(() =>
              reconcile({
                data: {
                  id: post.id,
                  revision: revision(post),
                  confirm: true,
                  outcome,
                  url,
                },
              }),
            )
          }
        />
      ))}
    </div>
  );
}
