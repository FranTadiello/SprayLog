import { useEffect } from "react";

const APP_NAME = "SprayLog";

/** Sets document.title to "<title> · SprayLog" while the page is mounted. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
