import { Icon } from "@/components/ui";
import { useTheme } from "@/hooks";
import styles from "./ContrastToggle.module.css";

export function ContrastToggle() {
  const { isContrast, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isContrast}
      aria-label="High contrast"
      className={styles.toggle}
      onClick={toggleTheme}
    >
      <Icon name="contrast" />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </button>
  );
}
