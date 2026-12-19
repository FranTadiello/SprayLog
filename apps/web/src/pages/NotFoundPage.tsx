import { Button, EmptyState, PageTitle } from "@/components/ui";
import { usePageTitle } from "@/hooks";

/** Unknown route: same not-found screen as a missing job, with its own copy. */
export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <>
      <PageTitle visuallyHidden>Page not found</PageTitle>
      <EmptyState
        kind="not-found"
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Button variant="secondary" to="/">
            Back to jobs
          </Button>
        }
      />
    </>
  );
}
