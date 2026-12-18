import { vi } from "vitest";

/** Makes `(prefers-contrast: more)` match (or not). Other queries never match. */
export function mockPrefersContrast(more: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: more && query.includes("prefers-contrast: more"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}
