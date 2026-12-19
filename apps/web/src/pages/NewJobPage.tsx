import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageTitle, useToast } from "@/components/ui";
import { JobForm } from "@/features/jobs";
import { useCreateJob } from "@/features/jobs/hooks";
import { describeSaveError, type SaveErrorInfo } from "@/features/jobs/utils";
import { usePageTitle } from "@/hooks";
import styles from "./JobFormPage.module.css";

export function NewJobPage() {
  usePageTitle("New job");
  const navigate = useNavigate();
  const { showToast } = useToast();
  const createJob = useCreateJob();
  // Synchronous in-flight guard: `isPending` is stale when two submits land before React re-renders.
  const inFlight = useRef(false);
  const [saveError, setSaveError] = useState<SaveErrorInfo | undefined>();

  return (
    <div className={styles.page}>
      <PageTitle>New job</PageTitle>
      <JobForm
        mode="create"
        submitting={createJob.isPending}
        serverErrors={saveError?.fieldErrors}
        formError={saveError?.formError}
        onSubmit={(input) => {
          if (inFlight.current) return;
          inFlight.current = true;
          setSaveError(undefined);
          createJob.mutate(input, {
            onSuccess: () => {
              void navigate("/");
              showToast("Job saved");
            },
            onError: (error) => setSaveError(describeSaveError(error)),
            onSettled: () => {
              inFlight.current = false;
            },
          });
        }}
      />
    </div>
  );
}
