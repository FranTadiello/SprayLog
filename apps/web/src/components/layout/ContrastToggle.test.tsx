import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { renderWithProviders } from "@/test/render";
import { ContrastToggle } from "./ContrastToggle";

describe("ContrastToggle", () => {
  it("toggles data-theme and persists the choice", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ContrastToggle />);
    const toggle = screen.getByRole("switch", { name: "High contrast" });
    expect(toggle).toHaveAttribute("aria-checked", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("contrast");

    await user.click(toggle);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBeUndefined());
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("normal");
  });

  it("is operable with the keyboard", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ContrastToggle />);
    await user.tab();
    expect(screen.getByRole("switch")).toHaveFocus();
    await user.keyboard(" ");
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.documentElement.dataset.theme).toBeUndefined());
  });

  it("starts in contrast when stored", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "contrast");
    renderWithProviders(<ContrastToggle />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });
});
