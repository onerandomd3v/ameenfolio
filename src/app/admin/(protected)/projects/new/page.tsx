import { ProjectForm } from "@/components/admin/project-form";
import { getAdminProjectArticleOptions } from "@/db/queries";

export default async function NewProjectPage() {
  const postOptions = await getAdminProjectArticleOptions();
  return <ProjectForm postOptions={postOptions} />;
}
