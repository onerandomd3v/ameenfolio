"use client";

import { useState } from "react";
import { Newspaper } from "lucide-react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProjectArticleSummary } from "@/db/queries";
import { formatPostMonth, toDateAttribute } from "@/lib/writing/format";

export function ProjectArticlesButton({
  projectTitle,
  articles,
}: {
  projectTitle: string;
  articles: ProjectArticleSummary[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${articles.length} linked ${articles.length === 1 ? "article" : "articles"} about ${projectTitle}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-bippy-reaction="curious"
        data-bippy-safe-zone
        className="inline-flex min-h-6 items-center gap-1 rounded-sm font-mono text-[11px] tabular-nums text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <span>{articles.length}</span>
        <Newspaper className="size-3.5" aria-hidden="true" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[min(80vh,34rem)] gap-4 overflow-y-auto sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Articles about {projectTitle}</DialogTitle>
            <DialogDescription>
              {articles.length} linked{" "}
              {articles.length === 1 ? "article" : "articles"}
            </DialogDescription>
          </DialogHeader>
          <ul className="-my-2 divide-y divide-border/60">
            {articles.map((article) => (
              <li key={article.slug}>
                <Link
                  href={`/writing/${article.slug}`}
                  onClick={() => setOpen(false)}
                  data-bippy-reaction="curious"
                  data-bippy-safe-zone
                  className="group flex min-h-12 items-center gap-3 py-3 focus-visible:outline-none"
                >
                  <Newspaper
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 text-[13px] leading-5 text-foreground transition-colors group-hover:text-muted-foreground group-focus-visible:text-muted-foreground">
                    {article.title}
                  </span>
                  <time
                    dateTime={toDateAttribute(article.publishedAt)}
                    className="shrink-0 whitespace-nowrap font-mono text-[10px] tabular-nums text-muted-foreground"
                  >
                    {formatPostMonth(article.publishedAt)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
