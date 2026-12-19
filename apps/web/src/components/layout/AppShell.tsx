import type { ReactNode } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useBackTarget, useScrollToTop } from "@/hooks";
import { AppHeader } from "./AppHeader";
import styles from "./AppShell.module.css";

export function AppShell({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  const back = useBackTarget();
  useScrollToTop();

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      {/* The header spans the full width; its content stays in the centered column. */}
      <AppHeader
        onBack={
          back
            ? () => void navigate(back.to, { replace: true, ...(back.state ? { state: back.state } : {}) })
            : undefined
        }
      />
      <main id="main" className={styles.main} tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
