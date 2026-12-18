import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createQueryClient, queryClient } from "@/api";

describe("queryClient", () => {
  it("has the agreed query defaults", () => {
    expect(createQueryClient().getDefaultOptions().queries).toMatchObject({
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    });
  });

  it("leaves mutation defaults untouched", () => {
    expect(createQueryClient().getDefaultOptions().mutations).toBeUndefined();
  });

  it("createQueryClient returns independent instances; the shared one is a QueryClient", () => {
    expect(createQueryClient()).not.toBe(createQueryClient());
    expect(queryClient).toBeInstanceOf(QueryClient);
  });
});
