"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import {
  refreshPublicContent,
  validationFailure,
  type ActionResult,
} from "@/app/admin/actions/shared";
import { getDb } from "@/db/client";
import { projectHighlights, projects } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/server";
import { logServer } from "@/lib/logger";
import { assertStoredUpload, deleteObject } from "@/lib/storage/server";
import { projectSchema, type ProjectInput } from "@/lib/validation";

export async function saveProject(
  input: ProjectInput,
  id?: string,
  publish?: boolean,
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const { highlights, ...projectInput } = parsed.data;
  // published is not on the form. Creating from the Post button publishes;
  // saving a draft leaves it alone, which is what `publish` carries.
  const values = {
    ...projectInput,
    url: projectInput.url || null,
    githubUrl: projectInput.githubUrl || null,
    iconKey: projectInput.iconKey ?? null,
    iconAlt: projectInput.iconAlt || null,
    homepageImageKey: projectInput.homepageImageKey ?? null,
    ...(publish === undefined ? {} : { published: publish }),
  };
  try {
    if (values.iconKey) {
      await assertStoredUpload(values.iconKey, "icon");
    }
    if (values.homepageImageKey) {
      await assertStoredUpload(values.homepageImageKey, "project-image");
    }
    if (id) {
      const previous = await getDb()
        .select({
          iconKey: projects.iconKey,
          homepageImageKey: projects.homepageImageKey,
        })
        .from(projects)
        .where(eq(projects.id, id));
      // Icon-only agent updates predate the homepage artwork field. If a caller
      // omits it, retain the existing image instead of clearing and deleting it.
      const homepageImageKey =
        projectInput.homepageImageKey === undefined
          ? (previous[0]?.homepageImageKey ?? null)
          : values.homepageImageKey;
      if (homepageImageKey) {
        await assertStoredUpload(homepageImageKey, "project-image");
      }
      const [row] = await getDb()
        .update(projects)
        .set({ ...values, homepageImageKey, updatedAt: new Date() })
        .where(eq(projects.id, id))
        .returning({ id: projects.id });
      if (!row) return { ok: false, message: "Project not found." };
      if (highlights !== undefined) {
        const rows = highlights.map((highlight) => ({
          projectId: id,
          body: highlight.body,
          displayOrder: highlight.displayOrder,
        }));
        const highlightWrites: BatchItem<"pg">[] = [
          getDb()
            .delete(projectHighlights)
            .where(eq(projectHighlights.projectId, id)),
        ];
        if (rows.length) {
          highlightWrites.push(getDb().insert(projectHighlights).values(rows));
        }
        await getDb().batch(
          highlightWrites as [BatchItem<"pg">, ...BatchItem<"pg">[]],
        );
      }
      refreshPublicContent();
      if (previous[0]?.iconKey !== values.iconKey) {
        await deleteObject(previous[0]?.iconKey);
      }
      if (previous[0]?.homepageImageKey !== homepageImageKey) {
        await deleteObject(previous[0]?.homepageImageKey);
      }
      return { ok: true, id: row.id };
    }

    const projectId = randomUUID();
    const writes: BatchItem<"pg">[] = [
      getDb()
        .insert(projects)
        .values({ ...values, id: projectId }),
    ];
    if (highlights?.length) {
      writes.push(
        getDb()
          .insert(projectHighlights)
          .values(
            highlights.map((highlight) => ({
              projectId,
              body: highlight.body,
              displayOrder: highlight.displayOrder,
            })),
          ),
      );
    }
    await getDb().batch(writes as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
    refreshPublicContent();
    return { ok: true, id: projectId };
  } catch (error) {
    logServer("error", "crud.project_failed", { id, error: String(error) });
    return { ok: false, message: "The project could not be saved." };
  }
}

export async function deleteProject(id: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    const [deleted] = await getDb()
      .delete(projects)
      .where(eq(projects.id, id))
      .returning({
        iconKey: projects.iconKey,
        homepageImageKey: projects.homepageImageKey,
      });
    if (!deleted) return { ok: false, message: "Project not found." };
    refreshPublicContent();
    await deleteObject(deleted.iconKey);
    await deleteObject(deleted.homepageImageKey);
    return { ok: true };
  } catch (error) {
    logServer("error", "crud.project_delete_failed", {
      id,
      error: String(error),
    });
    return { ok: false, message: "The project could not be deleted." };
  }
}
