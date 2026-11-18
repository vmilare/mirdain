import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureSummary, Portfolio, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { LANGUAGES, switchLanguage } from "../i18n.ts";
import type { Language } from "../i18n.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import { applyTheme, savedTheme, saveTheme, THEMES } from "../theme.ts";
import type { Theme } from "../theme.ts";
import type { Wire } from "../wire.ts";
import { Avatar } from "./Avatar.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface SidebarProps {
  portfolio: Wire<Portfolio> | null;
  route: Route;
  navigate: (route: Route) => void;
  user: Wire<User>;
  onSignOut: () => void;
}

// The left column, after the approved mock and the founder's structure
// (PRD 01, R2): the brand; Company; Products with each product's features
// under it; and at the bottom who is signed in, their language and theme.
// Below 860px wide, styles.css turns it into a bar across the top.
export function Sidebar(props: SidebarProps): JSX.Element {
  return (
    <aside className="side">
      <Brand />
      <WorkspaceNav portfolio={props.portfolio} route={props.route} navigate={props.navigate} />
      <Preferences user={props.user} onSignOut={props.onSignOut} />
    </aside>
  );
}

// Both symbol files ship as they are (brand rule: no recolouring); CSS shows
// the reversed one on dark backgrounds. alt="" because the name follows.
function Brand(): JSX.Element {
  return (
    <div className="brand">
      <img className="brand-mark on-light" src="/brand/mirdain-symbol.svg" alt="" />
      <img className="brand-mark on-dark" src="/brand/mirdain-symbol-reversed.svg" alt="" />
      <span>{APP_NAME}</span>
    </div>
  );
}

interface WorkspaceNavProps {
  portfolio: Wire<Portfolio> | null;
  route: Route;
  navigate: (route: Route) => void;
}

function WorkspaceNav(props: WorkspaceNavProps): JSX.Element {
  const { t }: Text = useText();
  const products: Wire<ProductSummary[]> = props.portfolio?.products ?? [];
  return (
    <nav className="nav" aria-label={t("nav.workspace")}>
      <span className="nav-title">{t("nav.workspace")}</span>
      <RouteLink
        to={{ page: "company" }}
        navigate={props.navigate}
        className="nav-item"
        current={props.route.page === "company"}
      >
        {t("nav.company")}
      </RouteLink>
      <RouteLink
        to={{ page: "products" }}
        navigate={props.navigate}
        className="nav-item"
        current={props.route.page === "products"}
      >
        {t("nav.products")}
      </RouteLink>
      {products.map(
        (summary: Wire<ProductSummary>): JSX.Element => (
          <ProductNav key={summary.product.id} summary={summary} route={props.route} navigate={props.navigate} />
        ),
      )}
    </nav>
  );
}

interface ProductNavProps {
  summary: Wire<ProductSummary>;
  route: Route;
  navigate: (route: Route) => void;
}

// One product, and its features indented under it.
function ProductNav(props: ProductNavProps): JSX.Element {
  const productId: string = props.summary.product.id;
  const isOpen: boolean = props.route.page === "product" && props.route.productId === productId;
  return (
    <>
      <RouteLink
        to={{ page: "product", productId: productId }}
        navigate={props.navigate}
        className="nav-item nav-product"
        current={isOpen}
      >
        {props.summary.product.name}
      </RouteLink>
      {props.summary.features.map(
        (item: Wire<FeatureSummary>): JSX.Element => (
          <RouteLink
            key={item.feature.id}
            to={{ page: "feature", featureId: item.feature.id }}
            navigate={props.navigate}
            className="nav-item nav-feature"
            current={props.route.page === "feature" && props.route.featureId === item.feature.id}
          >
            {item.feature.name}
          </RouteLink>
        ),
      )}
    </>
  );
}

interface PreferencesProps {
  user: Wire<User>;
  onSignOut: () => void;
}

function Preferences(props: PreferencesProps): JSX.Element {
  const { t, language }: Text = useText();
  const [theme, setTheme]: State<Theme> = useState<Theme>(savedTheme());

  function changeLanguage(event: ChangeEvent<HTMLSelectElement>): void {
    switchLanguage(event.target.value === "pt-BR" ? "pt-BR" : "en");
  }

  function changeTheme(next: Theme): void {
    setTheme(next);
    saveTheme(next);
    applyTheme(next);
  }

  return (
    <div className="side-foot">
      <div className="field">
        <span>{t("app.you")}</span>
        <span className="who">
          <Avatar name={props.user.name} />
          <span className="who-name">{props.user.name}</span>
          <button type="button" className="ghost" onClick={props.onSignOut}>
            {t("app.signOut")}
          </button>
        </span>
      </div>
      <label className="field">
        <span>{t("app.language")}</span>
        <select value={language} onChange={changeLanguage}>
          {LANGUAGES.map(
            (option: Language): JSX.Element => (
              <option key={option} value={option}>
                {t(`languageName.${option}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="field">
        <span>{t("app.theme")}</span>
        <span className="seg" role="group" aria-label={t("app.theme")}>
          {THEMES.map(
            (option: Theme): JSX.Element => (
              <button key={option} type="button" aria-pressed={theme === option} onClick={(): void => changeTheme(option)}>
                {t(`theme.${option}`)}
              </button>
            ),
          )}
        </span>
      </div>
    </div>
  );
}
