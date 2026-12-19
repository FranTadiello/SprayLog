import { QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { createQueryClient } from "@/api";
import { ToastProvider } from "@/components/ui";
import { ThemeProvider } from "@/hooks";

interface Options {
  route?: string;
}

/** Renders UI inside theme, query and router providers (fresh QueryClient per call). */
export function renderWithProviders(ui: ReactElement, { route = "/" }: Options = {}): RenderResult {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

/** Renders the real route table (AppShell + pages) at the given URL. */
export function renderApp(routes: RouteObject[], route = "/"): RenderResult {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false } });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

/** Like renderApp, but with a seeded history stack (so Back can be exercised) and the router exposed. */
export function renderAppWithHistory(routes: RouteObject[], entries: string[], index = entries.length - 1) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false } });
  const router = createMemoryRouter(routes, { initialEntries: entries, initialIndex: index });
  const result = render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...result, router };
}
