import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** A new page always opens at its top. Only the path counts: changing filters in the query string keeps the scroll. */
export function useScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
}
