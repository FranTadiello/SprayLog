import { useParams } from "react-router-dom";
import { PageTitle } from "@/components/ui";
import { JobDetail, JobDetailError, JobDetailLoading, JobDetailNotFound } from "@/features/jobs";
import { useJob } from "@/features/jobs/hooks";
import { isNotFoundError, parseJobId } from "@/features/jobs/utils";
import { usePageTitle } from "@/hooks";

export function JobDetailPage() {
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
  usePageTitle(query.data?.fieldName ?? (isNotFoundError(query.error) ? "Job not found" : "Job"));

  if (query.isPending) {
    return (
      <>
        <PageTitle visuallyHidden>Job details</PageTitle>
        <JobDetailLoading />
      </>
    );
  }
  if (query.isError) {
    return isNotFoundError(query.error) ? (
      <JobDetailNotFound />
    ) : (
      <JobDetailError error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  return <JobDetail job={query.data} />;
}
