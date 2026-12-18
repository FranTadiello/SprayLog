import type { SVGProps } from "react";
import { icons, type IconName } from "./icons";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name" | "title"> {
  name: IconName;
  /** Pixel size (width and height). */
  size?: number;
  /** Accessible name. Omit for decorative icons (they get aria-hidden). */
  title?: string;
}

export function Icon({ name, size = 24, title, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {icons[name]}
    </svg>
  );
}
