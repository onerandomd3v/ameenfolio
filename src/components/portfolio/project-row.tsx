import type { Project } from "@/db/schema";
import { AssetIcon } from "@/components/portfolio/asset-icon";

// Compact homepage project entry with the project mark and year, following
// the reference Highlights list.
export function ProjectRow({ project }: { project: Project }) {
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
      <span className="shrink-0 self-start pt-0.5 text-xs italic text-muted-foreground">
        {project.createdAt.getFullYear()}
      </span>
    </>
  );
  const className =
    "group flex items-start gap-3 border-b border-border py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4";

  return destination ? (
    <a
      href={destination}
      target="_blank"
      rel="noreferrer"
      data-bippy-reaction="curious"
      data-bippy-project
      data-bippy-safe-zone
      className={className}
    >
      {content}
    </a>
  ) : (
    <div
      data-bippy-reaction="curious"
      data-bippy-project
      data-bippy-safe-zone
      className={className}
    >
      {content}
    </div>
  );
}
