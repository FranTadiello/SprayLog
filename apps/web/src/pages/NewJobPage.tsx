import { useNavigate } from "react-router-dom";
import { PageTitle, useToast } from "@/components/ui";
import { JobForm } from "@/features/jobs";
import { useCreateJob, useSaveFlow } from "@/features/jobs/hooks";
import { usePageTitle } from "@/hooks";
import styles from "./JobFormPage.module.css";

export function NewJobPage() {
  usePageTitle("New job");
  const navigate = useNavigate();
  const { showToast } = useToast();
  const createJob = useCreateJob();
  const { save, saveError } = useSaveFlow();

  return (
    <div className={styles.page}>
      <PageTitle>New job</PageTitle>
      <JobForm
        mode="create"
        submitting={createJob.isPending}
        serverErrors={saveError?.fieldErrors}
        formError={saveError?.formError}
        onSubmit={(input) =>
          save(
            (callbacks) => createJob.mutate(input, callbacks),
            () => {
              void navigate("/", { replace: true });
              showToast("Job saved");
            },
          )
        }
      />
    </div>
  );
}
