import type { JSX, MouseEvent, ReactNode } from "react";
import { pathOf } from "../router.ts";
import type { Route } from "../router.ts";

export interface RouteLinkProps {
  to: Route;
  navigate: (route: Route) => void;
  className?: string;
  current?: boolean;
  children: ReactNode;
}

// A real link (<a href>), so the browser shows the address on hover and
// ctrl-click or middle-click opens a new tab. A plain click is caught and
// handled in the page, without reloading it.
export function RouteLink(props: RouteLinkProps): JSX.Element {
  function onClick(event: MouseEvent<HTMLAnchorElement>): void {
    const opensElsewhere: boolean = event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
    if (opensElsewhere) {
      return;
    }
    event.preventDefault();
    props.navigate(props.to);
  }

  return (
    <a
      href={pathOf(props.to)}
      className={props.className}
      aria-current={props.current === true ? "page" : undefined}
      onClick={onClick}
    >
      {props.children}
    </a>
  );
}
