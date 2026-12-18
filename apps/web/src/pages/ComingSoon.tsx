import { PageTitle } from "@/components/ui";
import { usePageTitle } from "@/hooks";

export function ComingSoon({ title }: { title: string }) {
  usePageTitle(title);
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p>Coming soon</p>
    </>
  );
}
