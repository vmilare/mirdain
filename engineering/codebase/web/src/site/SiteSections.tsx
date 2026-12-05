import { useState } from "react";
import type { JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";

// The middle sections of the marketing website. Each list below is a union
// of translation-key names, so a misspelled key fails the type check.

type Pain = "spreadsheet" | "chatbot" | "afterwards";
const PAINS: Pain[] = ["spreadsheet", "chatbot", "afterwards"];

export function Problem(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section">
      <SectionHead title={t("site.problem.title")} lead={t("site.problem.lead")} />
      <div className="site-grid three">
        {PAINS.map(
          (pain: Pain): JSX.Element => (
            <article key={pain} className="site-card">
              <h3>{t(`site.problem.${pain}.title`)}</h3>
              <p className="muted">{t(`site.problem.${pain}.body`)}</p>
            </article>
          ),
        )}
      </div>
    </section>
  );
}

type Step = "setup" | "brief" | "map" | "iterate" | "defend";
const STEPS: Step[] = ["setup", "brief", "map", "iterate", "defend"];

export function HowItWorks(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section" id="how">
      <SectionHead title={t("site.how.title")} lead={t("site.how.lead")} />
      <ol className="site-steps">
        {STEPS.map(
          (step: Step, index: number): JSX.Element => (
            <li key={step}>
              <span className="site-step-number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{t(`site.how.${step}.title`)}</h3>
              <p className="muted">{t(`site.how.${step}.body`)}</p>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}

// The journey's steps, retaken from the finished demo on 2026-12-04.
type Screen = "drivers" | "sizing" | "pitch" | "projections";
const SCREENS: Screen[] = ["drivers", "sizing", "pitch", "projections"];

// One large screenshot at a time, picked with the same segmented control the
// app uses, so the screenshots stay readable.
export function Screens(): JSX.Element {
  const { t }: Text = useText();
  const [shown, setShown]: State<Screen> = useState<Screen>("drivers");
  return (
    <section className="site-section">
      <SectionHead title={t("site.screens.title")} lead={t("site.screens.lead")} />
      <span className="seg site-tabs" role="group" aria-label={t("site.screens.title")}>
        {SCREENS.map(
          (screen: Screen): JSX.Element => (
            <button key={screen} type="button" aria-pressed={shown === screen} onClick={(): void => setShown(screen)}>
              {t(`site.screens.${screen}.tab`)}
            </button>
          ),
        )}
      </span>
      <figure className="site-shot">
        <img src={`/site/${shown}.webp`} width={1440} height={900} alt={t(`site.screens.${shown}.caption`)} />
        <figcaption>{t(`site.screens.${shown}.caption`)}</figcaption>
      </figure>
    </section>
  );
}

type Capability = "trace" | "ai" | "scenarios" | "excel" | "company" | "products";
type Readiness = "live" | "next";

interface CapabilityItem {
  name: Capability;
  readiness: Readiness;
}

// Honest about what exists: "live" means it works in the prototype today.
const CAPABILITIES: CapabilityItem[] = [
  { name: "trace", readiness: "live" },
  { name: "ai", readiness: "live" },
  { name: "scenarios", readiness: "live" },
  { name: "excel", readiness: "live" },
  { name: "company", readiness: "live" },
  { name: "products", readiness: "live" },
];

export function Features(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section">
      <SectionHead title={t("site.features.title")} lead={t("site.features.lead")} />
      <div className="site-grid three">
        {CAPABILITIES.map(
          (item: CapabilityItem): JSX.Element => (
            <article key={item.name} className="site-card">
              <span className={`chip site-readiness ${item.readiness}`}>{t(`site.features.${item.readiness}`)}</span>
              <h3>{t(`site.features.${item.name}.title`)}</h3>
              <p className="muted">{t(`site.features.${item.name}.body`, { app: APP_NAME })}</p>
            </article>
          ),
        )}
      </div>
    </section>
  );
}

type Persona = "pm" | "head" | "fpa" | "cfo";
const PERSONAS: Persona[] = ["pm", "head", "fpa", "cfo"];

export function Audience(): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="site-section">
      <SectionHead title={t("site.audience.title")} lead={t("site.audience.lead")} />
      <div className="site-grid four">
        {PERSONAS.map(
          (persona: Persona): JSX.Element => (
            <article key={persona} className="site-card">
              <p className="site-eyebrow">{t(`site.audience.${persona}.tag`)}</p>
              <h3>{t(`site.audience.${persona}.role`)}</h3>
              <p className="muted">{t(`site.audience.${persona}.job`)}</p>
            </article>
          ),
        )}
      </div>
    </section>
  );
}

type Principle = "numbers" | "traced" | "humans" | "actuals";
const PRINCIPLES: Principle[] = ["numbers", "traced", "humans", "actuals"];

export function Principles(): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="site-band">
      <section className="site-section">
        <SectionHead title={t("site.principles.title")} lead="" />
        <div className="site-grid two">
          {PRINCIPLES.map(
            (principle: Principle): JSX.Element => (
              <div key={principle} className="site-principle">
                <h3>{t(`site.principles.${principle}.title`)}</h3>
                <p className="muted">{t(`site.principles.${principle}.body`)}</p>
              </div>
            ),
          )}
        </div>
      </section>
    </div>
  );
}

interface SectionHeadProps {
  title: string;
  lead: string;
}

function SectionHead(props: SectionHeadProps): JSX.Element {
  return (
    <div className="site-section-head">
      <h2 className="site-h2">{props.title}</h2>
      {props.lead !== "" && <p className="site-lead">{props.lead}</p>}
    </div>
  );
}
