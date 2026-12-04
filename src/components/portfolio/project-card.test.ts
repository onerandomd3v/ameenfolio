import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectCard } from "@/components/portfolio/project-card";
import type { Project } from "@/db/schema";

const project = {
  id: "f03acb77-c9e3-4e6c-b911-74421ad99d50",
  title: "Focused product",
  shortDescription: "A concise description of the product and its purpose.",
  url: "https://example.com",
  githubUrl: null,
  iconKey: null,
  iconAlt: null,
  homepageImageKey: null,
  iconName: "custom" as const,
  published: true,
  pinnedAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
} satisfies Project;

describe("ProjectCard", () => {
  it("keeps the project URL on the arrow and archive link separate", () => {
    const html = renderToStaticMarkup(createElement(ProjectCard, { project }));

    expect(html).toContain(
      '<a href="https://example.com" target="_blank" rel="noreferrer"',
    );
    expect(html.match(/<a\b/g)).toHaveLength(2);
    expect(html).toContain('href="/projects"');
    expect(html).toContain("data-bippy-safe-zone");
    expect(html).not.toContain("View live");
    expect(html).not.toContain("Source");
  });

  it("does not render a dead external link when no destination exists", () => {
    const html = renderToStaticMarkup(
      createElement(ProjectCard, {
        project: { ...project, url: null, githubUrl: null },
      }),
    );

    expect(html).not.toContain('target="_blank"');
    expect(html).toContain('href="/projects"');
  });
});

describe("ProjectCard icons", () => {
  const render = (overrides: Partial<Project>) =>
    renderToStaticMarkup(
      createElement(ProjectCard, { project: { ...project, ...overrides } }),
    );

  it("shows a stock mark instead of the placeholder tile", () => {
    // "P" is the placeholder for a project with no icon at all. Choosing
    // GitHub or Web has to replace it, not sit alongside it.
    expect(render({ iconName: "github" })).not.toContain(">P<");
    expect(render({ iconName: "web" })).not.toContain(">P<");
  });

  it("renders a different mark for each stock option", () => {
    expect(render({ iconName: "github" })).not.toBe(
      render({ iconName: "web" }),
    );
  });

  it("falls back to the lettered tile when nothing is uploaded", () => {
    expect(render({ iconName: "custom", iconKey: null })).toContain(">P<");
  });

  it("prefers the uploaded image over the placeholder", () => {
    const html = render({
      iconName: "custom",
      iconKey: "icons/2026/" + "a".repeat(48) + ".png",
      iconAlt: "Product logo",
    });

    // The adjacent project title labels the image, so the uploaded mark is
    // intentionally decorative to avoid repeating the same accessible name.
    expect(html).toContain('alt=""');
    expect(html).not.toContain(">P<");
  });
});
