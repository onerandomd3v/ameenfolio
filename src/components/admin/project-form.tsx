"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteProject, saveProject } from "@/app/admin/actions/projects";
import {
  AdminPage,
  FieldNote,
  FieldRow,
  SectionHeading,
} from "@/components/admin/admin-primitives";
import { LeaveGuard } from "@/components/admin/leave-guard";
import { LineInput, LineSelect } from "@/components/admin/line-input";
import { ProjectImageField } from "@/components/admin/project-image-field";
import { Button } from "@/components/ui/button";
import { projectIconOptions } from "@/config/project-icons";
import type { Project, ProjectHighlight } from "@/db/schema";
import { cleanupUpload } from "@/lib/storage/cleanup-upload";
import { useAdminBase } from "@/lib/use-admin-base";
import { projectFormSchema, type ProjectFormInput } from "@/lib/validation";
import { MAX_CARD_WORDS, countWords } from "@/lib/word-count";

type ProjectArticleOption = {
  id: string;
  title: string;
  slug: string;
  published: boolean;
};

const emptyProject: ProjectFormInput = {
  title: "",
  shortDescription: "",
  url: "",
  iconName: "custom",
  homepageImageKey: undefined,
  highlights: [],
  articlePostIds: [],
};

export function ProjectForm({
  project,
  highlights = [],
  postOptions = [],
}: {
  project?: Project & { articlePostIds?: string[] };
  highlights?: ProjectHighlight[];
  postOptions?: ProjectArticleOption[];
}) {
  const router = useRouter();
  const base = useAdminBase();
  const [leaving, setLeaving] = useState(false);
  const [leavingBusy, setLeavingBusy] = useState(false);
  const [pendingImageUploads, setPendingImageUploads] = useState(0);
  const imageUploadPending = pendingImageUploads > 0;
  const trackImageUpload = (pending: boolean) =>
    setPendingImageUploads((count) => Math.max(0, count + (pending ? 1 : -1)));
  const live = Boolean(project?.published);

  const form = useForm<ProjectFormInput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: project
      ? {
          title: project.title,
          shortDescription: project.shortDescription,
          url: project.url ?? "",
          githubUrl: project.githubUrl ?? undefined,
          iconKey: project.iconKey ?? undefined,
          iconAlt: project.iconAlt ?? undefined,
          homepageImageKey: project.homepageImageKey ?? undefined,
          iconName: project.iconName,
          highlights: highlights.map((item, index) => ({
            body: item.body,
            displayOrder: index,
          })),
          articlePostIds: project.articlePostIds ?? [],
        }
      : emptyProject,
  });
  const {
    register,
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
    setError,
    setValue,
  } = form;

  const iconName = useWatch({ control, name: "iconName" });
  const iconKey = useWatch({ control, name: "iconKey" });
  const homepageImageKey = useWatch({ control, name: "homepageImageKey" });
  const articlePostIds = useWatch({ control, name: "articlePostIds" }) ?? [];
  const description = useWatch({ control, name: "shortDescription" }) ?? "";
  const title = useWatch({ control, name: "title" }) ?? "";
  const { fields, append, remove } = useFieldArray({
    control,
    name: "highlights",
  });

  // What "unsaved work" means: anything typed. An untouched form has nothing
  // worth keeping, so leaving it needs no decision.
  const hasContent = Boolean(
    title.trim() ||
    description.trim() ||
    imageUploadPending ||
    iconKey !== (project?.iconKey ?? undefined) ||
    homepageImageKey !== (project?.homepageImageKey ?? null),
  );

  async function persist(values: ProjectFormInput, publish: boolean) {
    const { articlePostIds, ...projectValues } = values;
    const result = await saveProject(
      {
        ...projectValues,
        highlights: (projectValues.highlights ?? []).map(
          (highlight, index) => ({
            ...highlight,
            displayOrder: index,
          }),
        ),
      },
      project?.id,
      publish,
      articlePostIds,
    );
    if (!result.ok) {
      if (values.iconKey && values.iconKey !== project?.iconKey) {
        await cleanupUpload(values.iconKey);
        setValue("iconKey", undefined);
      }
      if (
        values.homepageImageKey &&
        values.homepageImageKey !== project?.homepageImageKey
      ) {
        await cleanupUpload(values.homepageImageKey);
        setValue("homepageImageKey", undefined);
      }
      Object.entries(result.fields ?? {}).forEach(([name, messages]) =>
        setError(name as keyof ProjectFormInput, { message: messages[0] }),
      );
      toast.error(result.message);
      return false;
    }
    return true;
  }

  async function post(values: ProjectFormInput) {
    if (!(await persist(values, true))) return;
    toast.success(live ? "Project updated." : "Project posted.");
    router.push(`${base}/projects`);
    router.refresh();
  }

  async function cancel() {
    if (isSubmitting || leavingBusy || imageUploadPending) return;

    // Already on the site, or nothing written: leaving needs no decision.
    if (live || !hasContent) {
      const values = getValues();
      if (values.iconKey && values.iconKey !== project?.iconKey) {
        await cleanupUpload(values.iconKey);
      }
      if (
        values.homepageImageKey &&
        values.homepageImageKey !== project?.homepageImageKey
      ) {
        await cleanupUpload(values.homepageImageKey);
      }
      router.push(`${base}/projects`);
      return;
    }
    setLeaving(true);
  }

  // `isSubmitting` only covers handlers run through handleSubmit, and these two
  // are called straight from the leave guard. Without a flag of their own the
  // guard's buttons stay live for the whole request, and a second click starts
  // a second save — which, with no unique constraint on a project, inserts a
  // second row.
  async function saveDraft() {
    if (leavingBusy || imageUploadPending) return;
    setLeavingBusy(true);
    try {
      const values = getValues();
      if (!(await persist(values, false))) return;
      setLeaving(false);
      toast.success("Saved as a draft.");
      router.push(`${base}/projects`);
      router.refresh();
    } finally {
      setLeavingBusy(false);
    }
  }

  async function discard() {
    if (leavingBusy) return;
    setLeavingBusy(true);
    try {
      // An icon uploaded for a project that is now being thrown away would
      // otherwise sit in storage with nothing pointing at it.
      const uploaded = getValues("iconKey");
      if (uploaded && uploaded !== project?.iconKey) {
        await cleanupUpload(uploaded);
      }
      const uploadedHomepageImage = getValues("homepageImageKey");
      if (
        uploadedHomepageImage &&
        uploadedHomepageImage !== project?.homepageImageKey
      ) {
        await cleanupUpload(uploadedHomepageImage);
      }
      setLeaving(false);
      if (project) await deleteProject(project.id);
      router.push(`${base}/projects`);
      router.refresh();
    } finally {
      setLeavingBusy(false);
    }
  }

  const words = countWords(description);

  return (
    <AdminPage
      title={project ? "Edit project" : "New project"}
      actions={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={cancel}
            disabled={imageUploadPending || isSubmitting || leavingBusy}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="project-form"
            disabled={isSubmitting || imageUploadPending}
          >
            {isSubmitting ? (
              <LoaderCircle data-icon="inline-start" className="animate-spin" />
            ) : null}
            Post
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit(post)}>
        <div className="max-w-[620px]">
          <SectionHeading>Project</SectionHeading>
          <FieldRow label="Title" note={errors.title ? "required" : undefined}>
            <LineInput
              placeholder="Name of the project"
              invalid={Boolean(errors.title)}
              {...register("title")}
            />
          </FieldRow>
          <FieldRow
            label="Description"
            align="start"
            note={
              <span className="font-mono tabular-nums">
                {words}/{MAX_CARD_WORDS} words
              </span>
            }
          >
            <LineInput
              as="textarea"
              rows={2}
              placeholder="What it does, in twelve words"
              invalid={Boolean(errors.shortDescription)}
              {...register("shortDescription")}
            />
          </FieldRow>
          <SectionHeading
            className="mt-8"
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  append({ body: "", displayOrder: fields.length })
                }
              >
                Add
              </Button>
            }
          >
            Highlights
          </SectionHeading>
          <FieldNote>
            Optional details shown when a project is expanded.
          </FieldNote>
          <div className="divide-y divide-border/60">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="flex min-w-0 items-center gap-2 py-2.5"
              >
                <LineInput
                  aria-label={`Highlight ${index + 1}`}
                  className="min-w-0 flex-1"
                  placeholder="What you built"
                  invalid={Boolean(errors.highlights?.[index]?.body)}
                  {...register(`highlights.${index}.body`)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label="Remove highlight"
                  onClick={() => remove(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          <FieldRow label="URL" note={errors.url ? "https:// only" : undefined}>
            <LineInput
              mono
              placeholder="https://"
              invalid={Boolean(errors.url)}
              {...register("url")}
            />
          </FieldRow>
          <FieldNote>
            This is the live project URL. GitHub can be added separately below.
          </FieldNote>
          <FieldRow
            label="GitHub URL"
            note={errors.githubUrl ? "https:// only" : "optional"}
          >
            <LineInput
              mono
              placeholder="https://github.com/..."
              invalid={Boolean(errors.githubUrl)}
              {...register("githubUrl")}
            />
          </FieldRow>

          <SectionHeading className="mt-8">Icon</SectionHeading>
          <FieldRow label="Source" note="for a project with no logo">
            <Controller
              control={control}
              name="iconName"
              render={({ field }) => (
                <LineSelect value={field.value} onChange={field.onChange}>
                  {projectIconOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </LineSelect>
              )}
            />
          </FieldRow>
          {iconName === "custom" ? (
            <>
              <FieldRow label="Image" align="start">
                <ProjectImageField
                  resourceType="icon"
                  value={iconKey}
                  initialValue={project?.iconKey ?? undefined}
                  disabled={isSubmitting || leavingBusy}
                  onChange={(key) => setValue("iconKey", key)}
                  onPendingChange={trackImageUpload}
                  error={errors.iconKey?.message}
                />
              </FieldRow>
              <FieldRow
                label="Alt text"
                note={errors.iconAlt ? "required with an upload" : undefined}
              >
                <LineInput
                  placeholder="Describe the image"
                  invalid={Boolean(errors.iconAlt)}
                  {...register("iconAlt")}
                />
              </FieldRow>
            </>
          ) : null}

          <SectionHeading className="mt-8">Homepage image</SectionHeading>
          <FieldNote>
            Optional square artwork shown in the homepage Recent Projects list.
            This is separate from the project icon.
          </FieldNote>
          <FieldRow label="Image" align="start">
            <ProjectImageField
              resourceType="project-image"
              value={homepageImageKey ?? undefined}
              initialValue={project?.homepageImageKey ?? undefined}
              disabled={isSubmitting || leavingBusy}
              onChange={(key) => setValue("homepageImageKey", key ?? null)}
              onPendingChange={trackImageUpload}
              error={errors.homepageImageKey?.message}
            />
          </FieldRow>

          <SectionHeading
            className="mt-8"
            meta={`${articlePostIds.length} selected`}
          >
            Articles
          </SectionHeading>
          <FieldNote>
            Link writing to this project. Published articles appear in the
            project&apos;s homepage article list.
          </FieldNote>
          <Controller
            control={control}
            name="articlePostIds"
            render={({ field }) => (
              <FieldRow label="Linked articles" align="start">
                {postOptions.length ? (
                  <div
                    role="group"
                    aria-label="Articles linked to this project"
                    className="max-h-64 divide-y divide-border/60 overflow-y-auto"
                  >
                    {postOptions.map((post) => {
                      const checked = (field.value ?? []).includes(post.id);
                      return (
                        <label
                          key={post.id}
                          htmlFor={`project-article-${post.id}`}
                          className="flex min-h-11 cursor-pointer items-center gap-3 py-2"
                        >
                          <input
                            id={`project-article-${post.id}`}
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => {
                              const current = field.value ?? [];
                              field.onChange(
                                event.currentTarget.checked
                                  ? [...current, post.id]
                                  : current.filter((id) => id !== post.id),
                              );
                            }}
                            className="size-4 shrink-0 accent-foreground"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] text-foreground">
                              {post.title}
                            </span>
                            <span className="block truncate font-mono text-[10px] text-muted-foreground">
                              /writing/{post.slug}
                            </span>
                          </span>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {post.published ? "Published" : "Draft"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-2 text-[12px] text-muted-foreground">
                    No articles yet. Add one from Writing first.
                  </p>
                )}
              </FieldRow>
            )}
          />

          <FieldNote>
            {live
              ? "Pin it from the projects list to show it on the homepage."
              : "Posting puts this on the site. Pin it from the projects list afterwards to show it on the homepage."}
          </FieldNote>
        </div>
      </form>

      <LeaveGuard
        open={leaving}
        noun="project"
        onOpenChange={setLeaving}
        onDiscard={discard}
        onSaveDraft={saveDraft}
        saving={leavingBusy || imageUploadPending}
      />
    </AdminPage>
  );
}
