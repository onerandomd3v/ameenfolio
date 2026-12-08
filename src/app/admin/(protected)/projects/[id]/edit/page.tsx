import { notFound } from "next/navigation";
import { getAdminProject, getAdminProjectArticleOptions } from "@/db/queries";
import { ProjectForm } from "@/components/admin/project-form";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [project, postOptions] = await Promise.all([
    getAdminProject(id),
    getAdminProjectArticleOptions(),
  ]);
  if (!project) notFound();

  return (
    <ProjectForm
      project={project}
      highlights={project.highlights}
      postOptions={postOptions}
    />
  );
}
