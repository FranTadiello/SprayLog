import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { Button } from "./Button";

describe("Button", () => {
  it("renders a real <button> with type=button by default", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
  });

  it("allows type=submit", () => {
    render(<Button type="submit">Send</Button>);
    expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute("type", "submit");
  });

  it.each(["primary", "secondary", "destructive"] as const)("renders the %s variant", (variant) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass(variant);
  });

  it("is primary by default and merges a custom class", () => {
    render(<Button className="extra">Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass("primary", "extra");
  });

  it("calls onClick on click", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is not clickable when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("activates with Enter and Space when focused", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await user.tab();
    expect(screen.getByRole("button", { name: "Go" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("is skipped by Tab when disabled", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Button disabled>Off</Button>
        <Button>On</Button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "On" })).toHaveFocus();
  });

  it("renders a link with the href when given `to`", () => {
    renderWithProviders(<Button to="/jobs/new">+ New job</Button>);
    const link = screen.getByRole("link", { name: "+ New job" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/jobs/new");
    expect(link).toHaveClass("primary");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("a link variant is activated with Enter", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Button to="/x" variant="secondary" onClick={(e) => e.preventDefault()}>
        Go
      </Button>,
    );
    await user.tab();
    expect(screen.getByRole("link", { name: "Go" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Go" })).toHaveClass("secondary");
  });
});
