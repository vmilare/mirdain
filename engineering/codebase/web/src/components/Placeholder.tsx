import type { JSX } from "react";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";

// Subtabs whose content a later PRD brings (the founder's choice,
// 2026-11-18: show the whole structure now, each unbuilt subtab saying what
// it will hold). When a PRD lands, its subtab leaves this list.
//
// `prd` names who brings it; null means the content is still an open
// decision (open decisions, "Feature management").
interface PendingSubtab {
  route: Route;
  prd: string | null;
}

const PENDING: PendingSubtab[] = [
  { route: { page: "company", section: "statements" }, prd: "PRD 02" },
  { route: { page: "company", section: "runway" }, prd: "PRD 02" },
  { route: { page: "company", section: "pro-forma" }, prd: "PRD 02" },
  { route: { page: "company", section: "goals" }, prd: "PRD 02" },
  { route: { page: "company", section: "import-export" }, prd: "PRD 02" },
  { route: { page: "products", section: "hypothetical" }, prd: "PRD 08" },
  { route: { page: "products", section: "implementation" }, prd: "PRD 08" },
  { route: { page: "features", section: "hypothetical" }, prd: null },
  { route: { page: "features", section: "goals" }, prd: null },
];

function findPending(route: Route): PendingSubtab | undefined {
  return PENDING.find((pending: PendingSubtab): boolean => {
    return pending.route.page === route.page && "section" in pending.route && "section" in route && pending.route.section === route.section;
  });
}

// True for a subtab that only has a placeholder so far.
export function isSoon(route: Route): boolean {
  return findPending(route) !== undefined;
}

export interface PlaceholderProps {
  route: Route;
}

// The page an unbuilt subtab shows: its name, what it will hold, and when.
export function Placeholder(props: PlaceholderProps): JSX.Element | null {
  const { t }: Text = useText();
  const pending: PendingSubtab | undefined = findPending(props.route);
  const route: Route = props.route;
  if (pending === undefined) {
    return null;
  }
  let title: string = "";
  let description: string = "";
  if (route.page === "company" && route.section !== "access") {
    title = t(`nav.section.company.${route.section}`);
    description = t(`placeholder.company.${route.section}`);
  } else if (route.page === "products" && (route.section === "hypothetical" || route.section === "implementation")) {
    title = t(`nav.section.products.${route.section}`);
    description = t(`placeholder.products.${route.section}`);
  } else if (route.page === "features" && (route.section === "hypothetical" || route.section === "goals")) {
    title = t(`nav.section.features.${route.section}`);
    description = t(`placeholder.features.${route.section}`);
  }
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="panel placeholder stack-tight">
        <p>{description}</p>
        <p className="small muted">{pending.prd === null ? t("placeholder.openDecision") : t("placeholder.comesWith", { prd: pending.prd })}</p>
      </div>
    </div>
  );
}
