import type { ReactElement } from "react";

const common = {
  strokeWidth: 2.5,
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** The 11 Figma icons (24x24 grid, 2.5px stroke, currentColor). */
export const icons = {
  back: <path d="M15.5 5L8.5 12L15.5 19" {...common} strokeLinecap="butt" strokeLinejoin="miter" />,
  calendar: (
    <>
      <path
        d="M5 5H19C20.1046 5 21 5.89543 21 7V19C21 20.1046 20.1046 21 19 21H5C3.89543 21 3 20.1046 3 19V7C3 5.89543 3.89543 5 5 5Z"
        {...common}
      />
      <path d="M3 10H21M8 3V7M16 3V7" {...common} />
    </>
  ),
  check: <path d="M4 12L9 17L20 6" {...common} />,
  chevron: <path d="M5 9L12 16L19 9" {...common} />,
  close: <path d="M6 6L18 18M18 6L6 18" {...common} />,
  contrast: (
    <>
      <path
        d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
        {...common}
      />
      <path
        d="M12 3C14.3869 3 16.6761 3.94821 18.364 5.63604C20.0518 7.32387 21 9.61305 21 12C21 14.3869 20.0518 16.6761 18.364 18.364C16.6761 20.0518 14.3869 21 12 21V3Z"
        fill="currentColor"
        {...common}
      />
    </>
  ),
  error: (
    <>
      <path
        d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
        {...common}
      />
      <path d="M12 7V13M12 16.5V17" {...common} />
    </>
  ),
  lock: (
    <>
      <path
        d="M7 11H17C18.1046 11 19 11.8954 19 13V19C19 20.1046 18.1046 21 17 21H7C5.89543 21 5 20.1046 5 19V13C5 11.8954 5.89543 11 7 11Z"
        {...common}
      />
      <path
        d="M8 11V8C8 6.93913 8.42143 5.92172 9.17157 5.17157C9.92172 4.42143 10.9391 4 12 4C13.0609 4 14.0783 4.42143 14.8284 5.17157C15.5786 5.92172 16 6.93913 16 8V11"
        {...common}
      />
    </>
  ),
  search: (
    <>
      <path
        d="M16 10C16 13.3137 13.3137 16 10 16C6.68629 16 4 13.3137 4 10C4 6.68629 6.68629 4 10 4C13.3137 4 16 6.68629 16 10Z"
        {...common}
      />
      <path d="M15 15L21 21" {...common} />
    </>
  ),
  trash: <path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16" {...common} />,
  warning: (
    <>
      <path d="M12 3L22 20H2L12 3Z" {...common} />
      <path d="M12 10V15M12 17.5V18" {...common} />
    </>
  ),
} satisfies Record<string, ReactElement>;

export type IconName = keyof typeof icons;
