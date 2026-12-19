import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import styles from "./Button.module.css";
import { cx } from "@/lib/cx";

/** `destructive` is the solid red confirm button inside a danger modal. */
export type ButtonVariant = "primary" | "secondary" | "destructive";

interface CommonProps {
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
}

export type ButtonProps = CommonProps & { to?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>;
export type ButtonLinkProps = CommonProps & { to: LinkProps["to"] } & Pick<LinkProps, "replace" | "state"> &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">;

function classes(variant: ButtonVariant, className?: string) {
  return cx(styles.button, styles[variant], className);
}

/**
 * Figma "Button": Primary / Secondary (and the solid red confirm of a danger modal), 56px high. Pass `to` to render a router link that looks
 * the same (navigation, e.g. "+ New job"); otherwise it is a real <button> (type defaults to "button").
 */
export function Button(props: ButtonProps | ButtonLinkProps) {
  if (props.to !== undefined) {
    const { variant = "primary", className, to, children, ...rest } = props;
    return (
      <Link to={to} className={classes(variant, className)} {...rest}>
        {children}
      </Link>
    );
  }
  const { variant = "primary", className, children, type = "button", ...rest } = props;
  return (
    <button type={type} className={classes(variant, className)} {...rest}>
      {children}
    </button>
  );
}
