import type { ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppHeader } from "./AppHeader";
import styles from "./AppShell.module.css";

export function AppShell({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  const showBack = pathname !== "/";

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      {/* The header spans the full width; its content stays in the centered column. */}
      <AppHeader showBack={showBack} />
      <main id="main" className={styles.main} tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
