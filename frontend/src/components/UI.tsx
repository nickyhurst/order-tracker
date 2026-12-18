import { Children, cloneElement, isValidElement, useId } from "react";
import type { ReactNode, ReactElement } from "react";
import type { Status } from "../types";
export function Icon({
  name,
}: {
  name:
    | "box"
    | "list"
    | "archive"
    | "tag"
    | "sun"
    | "moon"
    | "logout"
    | "plus"
    | "search"
    | "download"
    | "truck"
    | "check"
    | "clock"
    | "external"
    | "arrow"
    | "menu";
}) {
  const paths: Record<typeof name, ReactNode> = {
    box: (
      <>
        <path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5" />
      </>
    ),
    list: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </>
    ),
    archive: (
      <>
        <rect x="3" y="3" width="18" height="5" rx="1" />
        <path d="M5 8v13h14V8M10 12h4" />
      </>
    ),
    tag: (
      <>
        <path d="M20 3h-8L3 12l9 9 9-9V4z" />
        <circle cx="16" cy="8" r="1" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </>
    ),
    moon: <path d="M20.9 13.2A9 9 0 0 1 10.8 3.1a9 9 0 1 0 10.1 10.1Z" />,
    logout: <path d="M10 17l5-5-5-5m5 5H3m9-9h8v18h-8" />,
    plus: <path d="M12 5v14M5 12h14" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    download: <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" />,
    truck: (
      <>
        <path d="M2 5h13v12H2zM15 9h4l3 4v4h-7" />
        <circle cx="6" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </>
    ),
    check: <path d="m4 12 5 5L20 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6h4" />
      </>
    ),
    external: <path d="M14 3h7v7m0-7-11 11M11 5H4v15h15v-7" />,
    arrow: <path d="m15 5-7 7 7 7" />,
    menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  };
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
export function Badge({ status }: { status: Status }) {
  return (
    <span
      className={"status status--" + status.toLowerCase().replaceAll(" ", "-")}
    >
      <span />
      {status}
    </span>
  );
}
export function ErrorMessage({ message }: { message: string }) {
  return message ? (
    <div role="alert" className="error">
      {message}
    </div>
  ) : null;
}
export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <div className={"field" + (wide ? " field--wide" : "")}>
      <label htmlFor={id}>{label}</label>
      {Children.map(children, (child, index) =>
        index === 0 && isValidElement(child)
          ? cloneElement(child as ReactElement<{ id?: string }>, { id })
          : child,
      )}
    </div>
  );
}
export function External({
  href,
  children,
}: {
  href?: string;
  children: ReactNode;
}) {
  return href ? (
    <a
      className="external"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <Icon name="external" />
    </a>
  ) : (
    <span>{children}</span>
  );
}
