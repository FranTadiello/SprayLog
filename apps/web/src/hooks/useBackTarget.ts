import { useLocation } from "react-router-dom";

/** Router `state` the list leaves on the screens it opens, so Back can return to it with its filters. */
export interface BackState {
  /** The list's own address (path + query), e.g. `/?status=PLANNED`. */
  from?: string;
}

export interface BackTarget {
  to: string;
  state?: BackState;
}

/** Only an app-internal path is trusted; anything else (missing, external, `//host`) falls back to `/`. */
function listAddress(state: unknown): string {
  const from = (state as BackState | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/";
}

/**
 * Where the header Back goes: the parent in the screen hierarchy, never browser history.
 * Edit -> its job (the list address stays in `state`); job and New job -> the list with its filters (or `/`);
 * any unknown path -> `/`. The list itself has no Back (`null`).
 */
export function resolveBackTarget(pathname: string, state: unknown): BackTarget | null {
  if (pathname === "/") return null;
  const edit = /^\/jobs\/([^/]+)\/edit\/?$/.exec(pathname);
  if (edit) {
    const from = (state as BackState | null)?.from;
    return { to: `/jobs/${edit[1]}`, ...(from === undefined ? {} : { state: { from } }) };
  }
  if (/^\/jobs\/[^/]+\/?$/.test(pathname)) return { to: listAddress(state) };
  return { to: "/" };
}

export function useBackTarget(): BackTarget | null {
  const { pathname, state } = useLocation();
  return resolveBackTarget(pathname, state);
}

/** The `state` the list passes when it opens a job or New job: its own current address. */
export function useListOrigin(): BackState {
  const { pathname, search } = useLocation();
  return { from: `${pathname}${search}` };
}
