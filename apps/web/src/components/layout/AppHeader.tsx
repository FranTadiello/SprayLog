import { Icon } from "@/components/ui";
import { ContrastToggle } from "./ContrastToggle";
import styles from "./AppHeader.module.css";

export interface AppHeaderProps {
  /** Shows the Back button; the screen decides where it goes. */
  onBack?: () => void;
}

export function AppHeader({ onBack }: AppHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.left}>
          {onBack ? (
            <button type="button" className={styles.back} aria-label="Back" onClick={onBack}>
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
