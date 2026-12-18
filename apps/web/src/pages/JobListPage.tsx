import { PageTitle } from "@/components/ui";
import { useHealth, usePageTitle } from "@/hooks";

export function JobListPage() {
  usePageTitle("Jobs");
  const health = useHealth();
  const status = health.isPending ? "checking…" : health.isSuccess ? "online" : "offline";

  return (
    <>
      <PageTitle>Jobs</PageTitle>
      <p>Coming soon</p>
      <p role="status">API: {status}</p>
    </>
  );
}
