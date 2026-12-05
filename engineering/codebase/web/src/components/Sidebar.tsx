import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { LANGUAGES, switchLanguage } from "../i18n.ts";
import type { Language } from "../i18n.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text, Translate } from "../react-helpers.ts";
import { COMPANY_SECTIONS, FEATURES_SECTIONS, PRODUCTS_SECTIONS, SETTINGS_SECTIONS, TAB_HOMES, tabOf } from "../router.ts";
import type { Route, Tab } from "../router.ts";
import { applyTheme, savedTheme, saveTheme, THEMES } from "../theme.ts";
import type { Theme } from "../theme.ts";
import type { Wire } from "../wire.ts";
import { Avatar } from "./Avatar.tsx";
import { isSoon } from "./Placeholder.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface SidebarProps {
  route: Route;
  navigate: (route: Route) => void;
  user: Wire<User>;
  onSignOut: () => void;
}

// The left column, after the founder's structure (decision log, 2026-11-17)
// and the approved mock: the brand; the three tabs, Company, Products and
// Features, each with its subtabs under it; and at the bottom who is signed
// in, their language and theme. Below 860px wide, styles.css turns it into
// a bar across the top that shows only the open tab's subtabs.
export function Sidebar(props: SidebarProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <aside className="side">
      <Brand />
      <nav className="nav" aria-label={t("nav.workspace")}>
        <TabGroup tab="company" sections={subtabsOf("company")} route={props.route} navigate={props.navigate} />
        <TabGroup tab="products" sections={subtabsOf("products")} route={props.route} navigate={props.navigate} />
        <TabGroup tab="features" sections={subtabsOf("features")} route={props.route} navigate={props.navigate} />
        <TabGroup tab="settings" sections={subtabsOf("settings")} route={props.route} navigate={props.navigate} />
      </nav>
      <Preferences user={props.user} onSignOut={props.onSignOut} />
    </aside>
  );
}

// Each subtab as the route it opens.
function subtabsOf(tab: Tab): Route[] {
  const routes: Route[] = [];
  if (tab === "company") {
    for (const section of COMPANY_SECTIONS) {
      routes.push({ page: "company", section: section });
    }
  } else if (tab === "products") {
    for (const section of PRODUCTS_SECTIONS) {
      routes.push({ page: "products", section: section });
    }
  } else if (tab === "features") {
    for (const section of FEATURES_SECTIONS) {
      routes.push({ page: "features", section: section });
    }
  } else {
    for (const section of SETTINGS_SECTIONS) {
      routes.push({ page: "settings", section: section });
    }
  }
  return routes;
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

interface TabGroupProps {
  tab: Tab;
  sections: Route[];
  route: Route;
  navigate: (route: Route) => void;
}

// One tab: its name, then its subtabs. A product page counts as Products ›
// Existing, a feature page as Features › All features.
function TabGroup(props: TabGroupProps): JSX.Element {
  const { t }: Text = useText();
  const isOpenTab: boolean = tabOf(props.route) === props.tab;
  return (
    <div className={isOpenTab ? "nav-group open" : "nav-group"}>
      <RouteLink to={TAB_HOMES[props.tab]} navigate={props.navigate} className="nav-tab" current={isOpenTab}>
        {t(`nav.${props.tab}`)}
      </RouteLink>
      {props.sections.map(
        (section: Route): JSX.Element => (
          <RouteLink
            key={sectionKey(section)}
            to={section}
            navigate={props.navigate}
            className="nav-item nav-sub"
            current={isCurrentSection(props.route, section)}
          >
            <span>{sectionLabel(section, t)}</span>
            {isSoon(section) && <span className="soon">{t("nav.soon")}</span>}
          </RouteLink>
        ),
      )}
    </div>
  );
}

function sectionKey(section: Route): string {
  return "section" in section ? section.section : section.page;
}

function sectionLabel(section: Route, t: Translate): string {
  if (section.page === "company") {
    return t(`nav.section.company.${section.section}`);
  }
  if (section.page === "products") {
    return t(`nav.section.products.${section.section}`);
  }
  if (section.page === "features") {
    return t(`nav.section.features.${section.section}`);
  }
  if (section.page === "settings") {
    return t(`nav.section.settings.${section.section}`);
  }
  return "";
}

function isCurrentSection(route: Route, section: Route): boolean {
  if (route.page === "product") {
    return section.page === "products" && section.section === "all";
  }
  if (route.page === "feature") {
    return section.page === "features" && section.section === "all";
  }
  return route.page === section.page && "section" in route && "section" in section && route.section === section.section;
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
