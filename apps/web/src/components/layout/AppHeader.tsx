import { useNavigate } from "react-router-dom";
import { Icon } from "@/components/ui";
import { ContrastToggle } from "./ContrastToggle";
import styles from "./AppHeader.module.css";

export interface AppHeaderProps {
  showBack?: boolean;
  /** Defaults to navigating one step back in history. */
  onBack?: () => void;
}

export function AppHeader({ showBack = false, onBack }: AppHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.left}>
          {showBack ? (
            <button type="button" className={styles.back} aria-label="Back" onClick={onBack ?? (() => navigate(-1))}>
              <Icon name="back" />
            </button>
          ) : null}
          <div className={styles.brand}>
            <img src="/brand-mark.png" alt="" width={20} height={28} className={styles.mark} />
            <span className={styles.wordmark}>Spraylog</span>
          </div>
        </div>
        <ContrastToggle />
      </div>
    </header>
  );
}
