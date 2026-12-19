import { useCallback, useSyncExternalStore } from "react";

/** Tracks a CSS media query. Returns false where matchMedia is unavailable (SSR, bare jsdom). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = () => window.matchMedia?.(query).matches ?? false;
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
