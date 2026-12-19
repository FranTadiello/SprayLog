import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { configureAxe } from "vitest-axe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { renderWithProviders } from "@/test/render";
import { ConfirmModal, type ConfirmModalProps } from "./ConfirmModal";

function Harness({ children, ...props }: Partial<ConfirmModalProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open ? (
        <ConfirmModal
          title="Start job?"
          confirmLabel="Start job"
          onConfirm={() => undefined}
          onCancel={() => setOpen(false)}
          {...props}
        >
          {children ?? <p>The job status will change.</p>}
        </ConfirmModal>
      ) : null}
    </>
  );
}

async function openModal(props: Partial<ConfirmModalProps> = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole("button", { name: "Open" }));
  return user;
}

describe("ConfirmModal", () => {
  it("is a labelled, described dialog with focus on Cancel", async () => {
    await openModal();
    const dialog = screen.getByRole("dialog", { name: "Start job?" });
    expect(dialog).toHaveAccessibleDescription("The job status will change.");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Start job" })).toHaveAttribute("type", "submit");
  });

  it("puts focus on the field marked data-autofocus instead", async () => {
    await openModal({
      children: <input aria-label="Wind" data-autofocus="" />,
    });
    expect(screen.getByRole("textbox", { name: "Wind" })).toHaveFocus();
  });

  it("confirms with the button or with Enter in a field", async () => {
    const onConfirm = vi.fn();
    const user = await openModal({ onConfirm, children: <input aria-label="Wind" data-autofocus="" /> });
    await user.type(screen.getByRole("textbox", { name: "Wind" }), "{Enter}");
    await user.click(screen.getByRole("button", { name: "Start job" }));
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it("closes on Cancel and on Escape, and returns focus to the trigger", async () => {
    const user = await openModal();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("while pending shows the pending text, disables both buttons and ignores Escape", async () => {
    const onCancel = vi.fn();
    const user = await openModal({ pending: true, pendingLabel: "Starting…", onCancel });
    expect(screen.getByRole("button", { name: "Starting…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does nothing on Confirm when disabled, and announces an error", async () => {
    const onConfirm = vi.fn();
    const user = await openModal({ confirmDisabled: true, error: "Wind is too high.", onConfirm });
    expect(screen.getByRole("button", { name: "Start job" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Wind is too high.");
    await user.click(screen.getByRole("button", { name: "Start job" }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("the danger tone shows the warning icon and a solid destructive confirm button", async () => {
    await openModal({ tone: "danger", title: "Delete job?", confirmLabel: "Delete job" });
    const dialog = screen.getByRole("dialog", { name: "Delete job?" });
    expect(dialog.querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Delete job" }).className).toMatch(/destructive/);
  });
});

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

// jsdom has no layout engine, so color contrast is skipped here (guarded in tokens.test.ts).
const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

describe.each([
  ["normal", undefined],
  ["contrast", "contrast"],
] as const)("ConfirmModal accessibility (axe) in the %s theme", (_label, theme) => {
  it("has no violations while open", async () => {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    const { container } = renderWithProviders(
      <ConfirmModal title="Delete job?" tone="danger" confirmLabel="Delete job" onConfirm={vi.fn()} onCancel={vi.fn()}>
        <p>This cannot be undone.</p>
      </ConfirmModal>,
    );
    if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(await axe(container)).toHaveNoViolations();
  });
});
