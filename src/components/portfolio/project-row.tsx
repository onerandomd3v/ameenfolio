import type { Project } from "@/db/schema";
import Link from "next/link";
import { AssetIcon } from "@/components/portfolio/asset-icon";
import { ProjectArticlesButton } from "@/components/portfolio/project-articles-button";
import type { ProjectArticleSummary } from "@/db/queries";

// Compact homepage project entry with the project mark and year, following
// the reference Highlights list.
export function ProjectRow({
  project,
}: {
  project: Project & { articles?: ProjectArticleSummary[] };
}) {
  const destination = project.url ?? project.githubUrl;
  const content = (
    <>
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-accent sm:size-[68px]">
        {project.homepageImageKey ? (
          <AssetIcon
            objectKey={project.homepageImageKey}
            alt={`${project.title} project image`}
            size="project-thumb"
          />
        ) : (
          <span
            className="text-xl font-semibold text-muted-foreground"
            aria-hidden="true"
          >
            {project.title.slice(0, 1)}
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold text-foreground transition-colors group-hover:underline group-hover:underline-offset-4">
          {project.title}
        </h3>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {project.shortDescription}
        </p>
      </div>
    </>
  );
  const className =
    "flex items-stretch gap-3 border-b border-border py-4 sm:gap-4";

  return (
    <div className={className}>
      {destination ? (
        <a
          href={destination}
          target="_blank"
          rel="noreferrer"
          data-bippy-reaction="curious"
          data-bippy-project
          data-bippy-safe-zone
          className="group flex min-w-0 flex-1 items-start gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4"
        >
          {content}
        </a>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
          {content}
        </div>
      )}
      <div className="ml-auto flex shrink-0 flex-col items-end justify-between">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {project.articles?.length ? (
            <ProjectArticlesButton
              projectTitle={project.title}
              articles={project.articles}
            />
          ) : null}
          <span className="shrink-0 whitespace-nowrap text-xs italic text-muted-foreground">
            {project.createdAt.getFullYear()}
          </span>
        </div>
        <Link
          href="/projects"
          className="shrink-0 whitespace-nowrap text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          read more
        </Link>
      </div>
    </div>
  );
}
