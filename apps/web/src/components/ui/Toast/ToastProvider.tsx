import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Toast } from "./Toast";
import { ToastContext } from "./toastContext";
import styles from "./ToastProvider.module.css";

interface ActiveToast {
  id: number;
  message: string;
}

let nextId = 1;

/**
 * Mounted once above the router so a toast survives route changes. One toast at a time: a new one
 * replaces the current one. Later slices reuse `useToast().showToast(message)`.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const showToast = useCallback((message: string) => setToast({ id: nextId++, message }), []);
  const dismiss = useCallback(() => setToast(null), []);
  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <div className={styles.region}>
          <div className={styles.slot}>
            <Toast key={toast.id} message={toast.message} onDismiss={dismiss} />
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}
