import type { RouteObject } from "react-router-dom";
import { AppShell } from "@/components/layout";
import { EditJobPage, JobDetailPage, JobListPage, NewJobPage, NotFoundPage } from "@/pages";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <JobListPage /> },
      { path: "/jobs/new", element: <NewJobPage /> },
      { path: "/jobs/:id", element: <JobDetailPage /> },
      { path: "/jobs/:id/edit", element: <EditJobPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
