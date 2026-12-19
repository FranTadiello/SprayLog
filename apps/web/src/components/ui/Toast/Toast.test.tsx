import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Link } from "react-router-dom";
import { renderApp, renderWithProviders } from "@/test/render";
import { Toast, TOAST_DURATION_MS, ToastProvider, useToast } from "./index";

// userEvent awaits real timers inside Testing Library's async wrapper and would hang under vitest's fake
// timers, so these tests drive clicks with fireEvent.
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("Toast", () => {
  it("shows the message in a role=status element with a decorative icon and a named close button", () => {
    const { container } = render(<Toast message="Job saved" onDismiss={() => {}} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Job saved");
    expect(status.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Dismiss notification" })).toBeInTheDocument();
  });

  it("the close button dismisses", () => {
    const onDismiss = vi.fn();
    render(<Toast message="Job saved" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("auto-dismisses after 4 seconds, not before", () => {
    expect(TOAST_DURATION_MS).toBe(4000);
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} />);
    tick(3999);
    expect(onDismiss).not.toHaveBeenCalled();
    tick(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    tick(20000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does not dismiss while hovered, and restarts the full time after the pointer leaves", () => {
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} />);
    const status = screen.getByRole("status");
    tick(3000);
    fireEvent.mouseEnter(status);
    tick(60000);
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(status);
    tick(3999);
    expect(onDismiss).not.toHaveBeenCalled();
    tick(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does not dismiss while focus is inside (keyboard users), and restarts after blur", () => {
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} />);
    const close = screen.getByRole("button", { name: "Dismiss notification" });
    act(() => close.focus());
    tick(60000);
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => close.blur());
    tick(3999);
    expect(onDismiss).not.toHaveBeenCalled();
    tick(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("clears its timer when unmounted (nothing fires later)", () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<Toast message="Hi" onDismiss={onDismiss} />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    tick(10000);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

function Trigger({ message = "Job saved", label = "Show" }: { message?: string; label?: string }) {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast(message)}>
      {label}
    </button>
  );
}

describe("ToastProvider and useToast", () => {
  it("useToast outside a provider throws a clear error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Trigger />)).toThrow("useToast must be used inside <ToastProvider>.");
  });

  it("shows nothing until showToast is called, then a status with the message", () => {
    renderWithProviders(<Trigger />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByRole("status")).toHaveTextContent("Job saved");
  });

  it("disappears by itself after 4 seconds", () => {
    renderWithProviders(<Trigger />);
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    tick(3999);
    expect(screen.getByRole("status")).toBeInTheDocument();
    tick(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows one toast at a time: a new message replaces the old one and restarts the timer", () => {
    function Two() {
      const { showToast } = useToast();
      return (
        <>
          <button type="button" onClick={() => showToast("First")}>
            one
          </button>
          <button type="button" onClick={() => showToast("Second")}>
            two
          </button>
        </>
      );
    }
    renderWithProviders(<Two />);
    fireEvent.click(screen.getByRole("button", { name: "one" }));
    tick(3000);
    fireEvent.click(screen.getByRole("button", { name: "two" }));
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Second");
    expect(screen.queryByText("First")).not.toBeInTheDocument();
    tick(3999);
    expect(screen.getByRole("status")).toBeInTheDocument();
    tick(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("survives a route change (it lives above the router)", () => {
    renderApp(
      [
        {
          path: "/a",
          element: (
            <>
              <Trigger />
              <Link to="/b">go to b</Link>
            </>
          ),
        },
        { path: "/b", element: <h1>Page B</h1> },
      ],
      "/a",
    );
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    fireEvent.click(screen.getByRole("link", { name: "go to b" }));
    expect(screen.getByRole("heading", { name: "Page B" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Job saved");
    tick(4000);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("cleans up on unmount: no timers left, no warnings", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    tick(10000);
    expect(error).not.toHaveBeenCalled();
  });
});
