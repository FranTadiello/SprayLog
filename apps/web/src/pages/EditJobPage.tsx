import { canEdit } from "@spraylog/shared";
import { useNavigate, useParams } from "react-router-dom";
import type { JobDto } from "@/api";
import { Button, EmptyState, PageTitle, useToast } from "@/components/ui";
import { JobDetailError, JobDetailNotFound, JobForm, JobFormSkeleton } from "@/features/jobs";
import { useJob, useSaveFlow, useUpdateJob } from "@/features/jobs/hooks";
import { buildUpdateInput, isNotFoundError, jobToFormValues, parseJobId } from "@/features/jobs/utils";
import { useBackTarget, usePageTitle } from "@/hooks";
import styles from "./JobFormPage.module.css";

export function EditJobPage() {
  const jobId = parseJobId(useParams().id);
  // A malformed id is "not found" by definition: no request is made.
  if (jobId === null) return <InvalidJob />;
  return <LoadedJob id={jobId} />;
}

function InvalidJob() {
  usePageTitle("Job not found");
  return <JobDetailNotFound />;
}

function LoadedJob({ id }: { id: number }) {
  const query = useJob(id);
  usePageTitle(isNotFoundError(query.error) ? "Job not found" : "Edit job");

  if (query.isPending) {
    return (
      <div className={styles.page}>
        <PageTitle>Edit job</PageTitle>
        <JobFormSkeleton />
      </div>
    );
  }
  if (query.isError) {
    return isNotFoundError(query.error) ? (
      <JobDetailNotFound />
    ) : (
      <JobDetailError error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  if (!canEdit(query.data.status)) return <NotEditable id={id} />;
  return <EditForm job={query.data} />;
}

/** Deep link to a COMPLETED job: the detail page hides Edit, so this only covers a typed or stale URL. */
function NotEditable({ id }: { id: number }) {
  return (
    <div className={styles.page}>
      <PageTitle>Edit job</PageTitle>
      <EmptyState
        kind="not-found"
        title="Completed jobs can't be edited."
        description="This job is read-only. You can still open it to see its details."
        action={
          <Button variant="secondary" to={`/jobs/${id}`}>
            Back to job
          </Button>
        }
      />
    </div>
  );
}

function EditForm({ job }: { job: JobDto }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const updateJob = useUpdateJob(job.id);
  const { save, saveError } = useSaveFlow();
  // The job screen keeps the list address it was opened from, so its Back still returns to the filtered list.
  const back = useBackTarget() ?? { to: `/jobs/${job.id}` };
  const toJob = () => void navigate(back.to, { replace: true, ...(back.state ? { state: back.state } : {}) });

  return (
    <div className={styles.page}>
      <PageTitle>Edit job</PageTitle>
      <JobForm
        mode="edit"
        defaultValues={jobToFormValues(job)}
        submitLabel="Save changes"
        submitting={updateJob.isPending}
        serverErrors={saveError?.fieldErrors}
        formError={saveError?.formError}
        onSubmit={(input) => {
          const changes = buildUpdateInput(job, input);
          // Nothing changed: there is nothing to save, so go back to the job without a request or a toast.
          if (Object.keys(changes).length === 0) {
            toJob();
            return;
          }
          save(
            (callbacks) => updateJob.mutate(changes, callbacks),
            () => {
              toJob();
              showToast("Job updated");
            },
          );
        }}
      />
    </div>
  );
}
