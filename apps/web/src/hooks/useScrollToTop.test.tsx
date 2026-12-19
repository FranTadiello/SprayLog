import { renderHook } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { act, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useScrollToTop } from "./useScrollToTop";

function setup() {
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={["/"]}>{children}</MemoryRouter>
  );
  const { result } = renderHook(
    () => {
      useScrollToTop();
      return useNavigate();
    },
    { wrapper },
  );
  scrollTo.mockClear();
  return { scrollTo, navigate: result };
}

describe("useScrollToTop", () => {
  it("scrolls to the top when the path changes", () => {
    const { scrollTo, navigate } = setup();
    act(() => void navigate.current("/jobs/1"));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("keeps the scroll when only the query string changes", () => {
    const { scrollTo, navigate } = setup();
    act(() => void navigate.current("/?status=PLANNED"));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
