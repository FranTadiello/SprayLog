import { useId, type Ref } from "react";
import { Icon } from "../Icon";
import styles from "./ErrorSummary.module.css";

export interface ErrorSummaryItem {
  /** Form field name; passed back to `onSelect`. */
  name: string;
  /** Id of the control the link points to. */
  targetId: string;
  label: string;
  message: string;
}

export interface ErrorSummaryProps {
  /** Heading, e.g. "3 fields need attention. Fix them and save again." */
  heading: string;
  /** Invalid fields in form order, each a link to its control. Omit for a message-only summary. */
  items?: readonly ErrorSummaryItem[];
  /** Messages that belong to no field (e.g. from the server): plain list items, not links. */
  notes?: readonly string[];
  /** Focuses the field. Links keep a real `href` so they also work without it. */
  onSelect?: (name: string) => void;
  /** The page moves focus here after a failed submit. */
  ref?: Ref<HTMLElement>;
}

/** Figma "Error Summary": count + instruction, then one link per invalid field. */
export function ErrorSummary({ heading, items = [], notes = [], onSelect, ref }: ErrorSummaryProps) {
  const headingId = useId();
  return (
    <section ref={ref} tabIndex={-1} aria-labelledby={headingId} className={styles.summary}>
      <div className={styles.head}>
        <Icon name="error" className={styles.icon} />
        <h2 id={headingId} className={styles.heading}>
          {heading}
        </h2>
      </div>
      {items.length > 0 || notes.length > 0 ? (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.name}>
              <a
                href={`#${item.targetId}`}
                className={styles.link}
                onClick={(event) => {
                  if (!onSelect) return;
                  event.preventDefault();
                  onSelect(item.name);
                }}
              >
                {item.label}
              </a>
              <span>: {item.message}</span>
            </li>
          ))}
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
