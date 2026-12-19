import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError, NETWORK_ERROR } from "@/api";
import { JobListEmpty, JobListError, JobListLoading, JobListNoMatches } from "./JobListStates";

describe("JobListLoading", () => {
  it("announces 'Loading jobs…' once and shows four decorative skeletons", () => {
    const { container } = render(<JobListLoading />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
    expect(container.querySelectorAll('[aria-hidden="true"] > [aria-hidden="true"]')).toHaveLength(4);
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
  });
});

describe("JobListError", () => {
  it("shows the default connectivity copy and a Try again button", async () => {
    const onRetry = vi.fn();
    render(<JobListError error={new Error("boom")} onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t load jobs");
    expect(screen.getByText("Check your connection and try again.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps the default copy for a network error", () => {
    const error = new ApiError({ status: 0, code: NETWORK_ERROR, message: "Could not reach the server." });
    render(<JobListError error={error} onRetry={() => {}} />);
    expect(screen.queryByText("Could not reach the server.")).not.toBeInTheDocument();
    expect(screen.getByText("Check your connection and try again.")).toBeInTheDocument();
  });

  it("keeps the default copy for a generic status failure (UNKNOWN_ERROR)", () => {
    const error = new ApiError({ status: 502, code: "UNKNOWN_ERROR", message: "Request failed (502)" });
    render(<JobListError error={error} onRetry={() => {}} />);
    expect(screen.queryByText("Request failed (502)")).not.toBeInTheDocument();
  });

  it("shows the API's own message when it sent a coded error", () => {
    const error = new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Database is down." });
    render(<JobListError error={error} onRetry={() => {}} />);
    expect(screen.getByText("Database is down.")).toBeInTheDocument();
    expect(screen.queryByText("Check your connection and try again.")).not.toBeInTheDocument();
  });
});

describe("JobListEmpty / JobListNoMatches", () => {
  it("empty shows 'No jobs yet' with no action", () => {
    render(<JobListEmpty />);
    expect(screen.getByRole("heading", { name: "No jobs yet" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("no matches offers Clear filters", async () => {
    const onClear = vi.fn();
    render(<JobListNoMatches onClear={onClear} />);
    expect(screen.getByRole("heading", { name: "No jobs match your filters" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
