import { Link } from "react-router-dom";
import { PageTitle } from "@/components/ui";
import { usePageTitle } from "@/hooks";

export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <>
      <PageTitle>Page not found</PageTitle>
      <p>The page you are looking for does not exist.</p>
      <p>
        <Link to="/">Back to jobs</Link>
      </p>
    </>
  );
}
