import { act, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ContrastToggle } from "@/components/layout";
import { ThemeProvider, THEME_STORAGE_KEY, useTheme } from "@/hooks";
import { mockPrefersContrast } from "@/test/matchMedia";
import { renderWithProviders } from "@/test/render";

const theme = () => document.documentElement.dataset.theme;
const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

describe("useTheme", () => {
  it("defaults to normal with no data-theme and nothing stored", () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("normal");
    expect(result.current.isContrast).toBe(false);
    expect(theme()).toBeUndefined();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("applies a stored 'contrast' on mount", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "contrast");
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("contrast");
    expect(theme()).toBe("contrast");
  });

  it("uses prefers-contrast: more only when nothing is stored", () => {
    mockPrefersContrast(true);
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("contrast");
    expect(theme()).toBe("contrast");
  });

  it("does not write to storage just because of the media query", () => {
    mockPrefersContrast(true);
    renderHook(() => useTheme(), { wrapper });
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("lets a stored 'normal' win over prefers-contrast: more", () => {
    mockPrefersContrast(true);
    localStorage.setItem(THEME_STORAGE_KEY, "normal");
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("normal");
    expect(theme()).toBeUndefined();
  });

  it("lets a stored 'contrast' win when the media query does not match", () => {
    mockPrefersContrast(false);
    localStorage.setItem(THEME_STORAGE_KEY, "contrast");
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("contrast");
  });

  it.each(["dark", "", "CONTRAST", "true"])("ignores the invalid stored value %j (falls back to normal)", (value) => {
    localStorage.setItem(THEME_STORAGE_KEY, value);
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("normal");
    expect(theme()).toBeUndefined();
  });

  it("falls back to the media query when the stored value is invalid", () => {
    mockPrefersContrast(true);
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("contrast");
  });

  it("setTheme and toggleTheme update state, data-theme and storage", () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    act(() => result.current.setTheme("contrast"));
    expect(theme()).toBe("contrast");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("contrast");
    act(() => result.current.toggleTheme());
    expect(theme()).toBeUndefined();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("normal");
    act(() => result.current.toggleTheme());
    expect(result.current.isContrast).toBe(true);
  });

  it("still works when localStorage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("normal");
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("contrast");
    expect(theme()).toBe("contrast");
  });

  it("works when matchMedia is missing", () => {
    vi.stubGlobal("matchMedia", undefined);
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe("normal");
  });

  it("throws a helpful error outside a ThemeProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useTheme())).toThrow(/ThemeProvider/);
  });
});

describe("ContrastToggle theme integration", () => {
  it("reflects a prefers-contrast default as checked", () => {
    mockPrefersContrast(true);
    renderWithProviders(<ContrastToggle />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("reflects a stored 'normal' as unchecked even when the media query matches", () => {
    mockPrefersContrast(true);
    localStorage.setItem(THEME_STORAGE_KEY, "normal");
    renderWithProviders(<ContrastToggle />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    expect(theme()).toBeUndefined();
  });

  it("treats an invalid stored value as normal", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "banana");
    renderWithProviders(<ContrastToggle />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("is a named switch, a real button, and focusable (not tabindex=-1)", () => {
    renderWithProviders(<ContrastToggle />);
    const toggle = screen.getByRole("switch", { name: "High contrast" });
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle).toHaveAttribute("type", "button");
    expect(toggle).not.toHaveAttribute("tabindex", "-1");
    expect(toggle).not.toBeDisabled();
    toggle.focus();
    expect(toggle).toHaveFocus();
  });

  it("keeps focus on the toggle after activation and toggles repeatedly with Space/Enter", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ContrastToggle />);
    const toggle = screen.getByRole("switch");
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveFocus();
    await user.keyboard(" ");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await user.keyboard(" ");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("contrast");
  });

  it("hides its decorative icon and track from assistive tech", () => {
    renderWithProviders(<ContrastToggle />);
    const toggle = screen.getByRole("switch");
    for (const el of toggle.querySelectorAll("svg, span")) {
      expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });
});
