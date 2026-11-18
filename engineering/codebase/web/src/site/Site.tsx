import type { JSX } from "react";
import { APP_NAME, CONTACT_EMAIL, FOUNDER_NAME } from "../../../src/config/app.ts";
import { LANGUAGES, switchLanguage } from "../i18n.ts";
import type { Language } from "../i18n.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import { Audience, Features, HowItWorks, Principles, Problem, Screens } from "./SiteSections.tsx";
import "./site.css";

// The marketing website (PRD 07): one page that explains the product to the
// Haas evaluator, then leads to the founder or into the product. It lives
// at "/"; the product lives at PRODUCT_PATH (main.tsx picks between them).

export const PRODUCT_PATH: string = "/app";

// A mailto: link opens the visitor's email app with the address filled in.
// encodeURIComponent makes the subject safe inside a URL ("Mírdain" has an í).
const CONTACT_LINK: string = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(APP_NAME)}`;

export function Site(): JSX.Element {
  return (
    <div className="site">
      <SiteHeader />
      <main>
        <Hero />
        <Problem />
        <HowItWorks />
        <Screens />
        <Features />
        <Audience />
        <Principles />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader(): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="brand site-brand" href="/">
          <img className="brand-mark on-light" src="/brand/mirdain-symbol.svg" alt="" />
          <img className="brand-mark on-dark" src="/brand/mirdain-symbol-reversed.svg" alt="" />
          <span>{APP_NAME}</span>
        </a>
        <nav className="site-nav">
          <span className="seg" role="group" aria-label={t("site.nav.language")}>
            {LANGUAGES.map(
              (option: Language): JSX.Element => (
                <button key={option} type="button" aria-pressed={language === option} onClick={(): void => switchLanguage(option)}>
                  {option === "en" ? "EN" : "PT"}
                </button>
              ),
            )}
          </span>
          <a className="site-button ghost" href={CONTACT_LINK}>
            {t("site.nav.contact")}
          </a>
          <a className="site-button primary" href={PRODUCT_PATH}>
            {t("site.nav.access")}
          </a>
        </nav>
      </div>
    </header>
  );
}

function Hero(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section site-hero">
      <p className="site-eyebrow">{t("site.hero.eyebrow")}</p>
      <h1 className="site-title">{t("site.hero.title")}</h1>
      <p className="site-lead">{t("site.hero.lead", { app: APP_NAME })}</p>
      <CallsToAction />
      <p className="muted small">{t("site.hero.note")}</p>
      <figure className="site-shot site-hero-shot">
        <img src="/site/defend.webp" width={1440} height={900} alt={t("site.hero.shotAlt", { app: APP_NAME })} />
      </figure>
    </section>
  );
}

function Closing(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section site-closing">
      <h2 className="site-h2">{t("site.closing.title")}</h2>
      <p className="site-lead">{t("site.closing.lead")}</p>
      <CallsToAction />
      <p className="muted small">
        {FOUNDER_NAME} · <a href={CONTACT_LINK}>{CONTACT_EMAIL}</a>
      </p>
    </section>
  );
}

// The page's two ways out (PRD 07, R3 and R4), shown at the top and the end.
function CallsToAction(): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="site-actions">
      <a className="site-button primary large" href={PRODUCT_PATH}>
        {t("site.nav.access")}
      </a>
      <a className="site-button large" href={CONTACT_LINK}>
        {t("site.nav.contact")}
      </a>
    </div>
  );
}

function SiteFooter(): JSX.Element {
  const { t }: Text = useText();
  return (
    <footer className="site-footer">
      <span>{t("site.footer.made", { name: FOUNDER_NAME })}</span>
      <span>{t("site.footer.fictional")}</span>
    </footer>
  );
}
