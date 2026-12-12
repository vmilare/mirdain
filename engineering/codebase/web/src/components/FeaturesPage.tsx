import type { JSX } from "react";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStep, Product } from "../../../src/domain/portfolio.ts";
import type { AnalyzedFeature, FeatureOverview, ProductFeatures } from "../../../src/service/feature-overview-service.ts";
import type { FeatureSummary, FeatureView, Portfolio } from "../../../src/service/portfolio-service.ts";
import { fetchFeatureOverview } from "../api.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { StepMeter } from "./Journey.tsx";
import { NewFeatureForm } from "./NewFeatureForm.tsx";
import { RouteLink } from "./RouteLink.tsx";

// The Features tab (decision log, 2026-11-17): every feature (in analysis
// and analyzed, 2026-12-04), a new one, and where each is between idea and
// the CFO's approval.

export interface FeaturesPageProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
}

// Features › All features, in two blocks (founder, 2026-12-04), each
// grouped by product: in analysis (no pitch frozen yet) and analyzed (a
// pitch version frozen, with its base case and whether it's in the
// company forecast). Per product, the model's totals of the analyzed
// features' base cases.
export function AllFeatures(props: FeaturesPageProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const featureCount: number = countFeatures(props.portfolio);
  const loaded: Loaded<Wire<FeatureOverview>> = useLoader((): Promise<Wire<FeatureOverview>> => fetchFeatureOverview(), `feature-overview:${featureCount}`);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("features.title")}</h1>
          <p className="muted">{t("features.subtitle")}</p>
        </div>
        {canEdit && (
          <button type="button" className="primary" onClick={(): void => props.navigate({ page: "features", section: "new" })}>
            {t("product.addFeature")}
          </button>
        )}
      </div>
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {featureCount === 0 && <p className="muted">{t("features.none")}</p>}
      {featureCount > 0 && loaded.data !== null && (
        <>
          <InAnalysisBlock overview={loaded.data} navigate={props.navigate} />
          <AnalyzedBlock overview={loaded.data} navigate={props.navigate} />
        </>
      )}
    </div>
  );
}

function countFeatures(portfolio: Wire<Portfolio>): number {
  let count: number = 0;
  for (const summary of portfolio.products) {
    count += summary.features.length;
  }
  return count;
}

interface BlockProps {
  overview: Wire<FeatureOverview>;
  navigate: (route: Route) => void;
}

// Still on their journey; their numbers can still change.
function InAnalysisBlock(props: BlockProps): JSX.Element {
  const { t, language }: Text = useText();
  const products: Wire<ProductFeatures>[] = props.overview.products.filter((item: Wire<ProductFeatures>): boolean => item.inAnalysis.length > 0);
  let count: number = 0;
  for (const item of products) {
    count += item.inAnalysis.length;
  }
  return (
    <section className="panel stack-tight features-block">
      <div>
        <h2>{t("features.inAnalysis.title", { count: count })}</h2>
        <p className="small muted">{t("features.inAnalysis.sub")}</p>
      </div>
      {products.length === 0 && <p className="small muted">{t("features.inAnalysis.none")}</p>}
      {products.map(
        (item: Wire<ProductFeatures>): JSX.Element => (
          <div key={item.product.id} className="stack-tight">
            <ProductHeading product={item.product} navigate={props.navigate} detail={t("features.inAnalysis.count", { count: item.inAnalysis.length })} />
            <div className="features">
              {item.inAnalysis.map(
                (summary: Wire<FeatureSummary>): JSX.Element => (
                  <div key={summary.feature.id} className="feature">
                    <div className="feature-text">
                      <h3>
                        <RouteLink to={{ page: "feature", featureId: summary.feature.id, step: null }} navigate={props.navigate}>
                          {summary.feature.name}
                        </RouteLink>
                      </h3>
                      <div className="meta">
                        <StepMeter status={summary.status} />
                        <span>{t("product.proposedBy", { name: summary.feature.createdBy, date: formatDate(summary.feature.createdOn, language) })}</span>
                      </div>
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        ),
      )}
    </section>
  );
}

// A pitch version is frozen: the case is settled, and it can join the
// company forecast from the end of its pitch.
function AnalyzedBlock(props: BlockProps): JSX.Element {
  const { t, language }: Text = useText();
  const products: Wire<ProductFeatures>[] = props.overview.products.filter((item: Wire<ProductFeatures>): boolean => item.analyzed.length > 0);
  let count: number = 0;
  for (const item of products) {
    count += item.analyzed.length;
  }
  return (
    <section className="panel stack-tight features-block">
      <div>
        <h2>{t("features.analyzed.title", { count: count })}</h2>
        <p className="small muted">{t("features.analyzed.sub")}</p>
      </div>
      {products.length === 0 && <p className="small muted">{t("features.analyzed.none")}</p>}
      {products.map(
        (item: Wire<ProductFeatures>): JSX.Element => (
          <div key={item.product.id} className="stack-tight">
            <ProductHeading
              product={item.product}
              navigate={props.navigate}
              detail={t("features.analyzed.total", {
                count: item.analyzed.length,
                money: formatMoneyCompact(item.analyzedNetProfit, language),
                forecast: formatMoneyCompact(item.forecastNetProfit, language),
              })}
            />
            <div className="features">
              {item.analyzed.map(
                (feature: Wire<AnalyzedFeature>): JSX.Element => (
                  <AnalyzedCard key={feature.feature.id} feature={feature} navigate={props.navigate} />
                ),
              )}
            </div>
          </div>
        ),
      )}
    </section>
  );
}

export function AnalyzedCard(props: { feature: Wire<AnalyzedFeature>; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const feature: Wire<AnalyzedFeature> = props.feature;
  return (
    <div className="feature">
      <div className="feature-text">
        <h3>
          <RouteLink to={{ page: "feature", featureId: feature.feature.id, step: null }} navigate={props.navigate}>
            {feature.feature.name}
          </RouteLink>
        </h3>
        <p className="small">{baseCaseText(feature, t, language)}</p>
        <div className="meta">
          <ForecastChip feature={feature} />
          <span>{t("features.analyzed.frozen", { version: feature.version, name: feature.frozenBy, date: formatDate(feature.frozenOn, language) })}</span>
        </div>
      </div>
    </div>
  );
}

function baseCaseText(feature: Wire<AnalyzedFeature>, t: Text["t"], language: Text["language"]): string {
  if (feature.netProfitChange === null) {
    return t("features.analyzed.noCase");
  }
  const money: string = formatMoneyCompact(feature.netProfitChange, language);
  if (feature.paybackMonth === null) {
    return t("features.analyzed.caseNoPayback", { money: money });
  }
  return t("features.analyzed.case", { money: money, month: feature.paybackMonth });
}

// In the forecast (with which version), or not.
function ForecastChip(props: { feature: Wire<AnalyzedFeature> }): JSX.Element {
  const { t }: Text = useText();
  const version: number | null = props.feature.inForecast;
  if (version === null) {
    return <span className="chip">{t("features.analyzed.notInForecast")}</span>;
  }
  if (version !== props.feature.version) {
    return <span className="chip goal-pro">{t("features.analyzed.inForecastOlder", { version: version })}</span>;
  }
  return <span className="chip goal-pro">{t("features.analyzed.inForecast")}</span>;
}

function ProductHeading(props: { product: Wire<Product>; detail: string; navigate: (route: Route) => void }): JSX.Element {
  return (
    <h3 className="group-title">
      <RouteLink to={{ page: "product", productId: props.product.id }} navigate={props.navigate}>
        {props.product.name}
      </RouteLink>
      <span className="small muted"> · {props.detail}</span>
    </h3>
  );
}

export interface NewFeaturePageProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
  onChanged: () => void;
}

// Features › New feature: on any existing product. It lands on the new
// feature's page, with its case.
export function NewFeaturePage(props: NewFeaturePageProps): JSX.Element {
  const { t }: Text = useText();
  const products: Wire<Product[]> = [];
  for (const summary of props.portfolio.products) {
    if (summary.product.kind === "existing") {
      products.push(summary.product);
    }
  }

  function onAdded(view: Wire<FeatureView>): void {
    props.onChanged();
    props.navigate({ page: "feature", featureId: view.feature.id, step: null });
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("features.newTitle")}</h1>
          <p className="muted">{t("features.newSubtitle")}</p>
        </div>
      </div>
      {products.length === 0 ? <p className="muted">{t("products.none")}</p> : <NewFeatureForm products={products} onAdded={onAdded} onCancel={null} />}
    </div>
  );
}

interface BoardCard {
  item: Wire<FeatureSummary>;
  productName: string;
}

// Features › Implementation (R16): one column per step, each feature in the
// column of the step it's at.
export function FeatureImplementation(props: FeaturesPageProps): JSX.Element {
  const { t, language }: Text = useText();
  const columns: Map<ImplementationStep, BoardCard[]> = new Map<ImplementationStep, BoardCard[]>();
  for (const step of IMPLEMENTATION_STEPS) {
    columns.set(step, []);
  }
  for (const summary of props.portfolio.products) {
    for (const item of summary.features) {
      columns.get(item.status.step)?.push({ item: item, productName: summary.product.name });
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("features.implementationTitle")}</h1>
          <p className="muted">{t("features.implementationSubtitle")}</p>
        </div>
      </div>
      <div className="board-scroll">
        <div className="board">
          {IMPLEMENTATION_STEPS.map(
            (step: ImplementationStep): JSX.Element => (
              <div key={step} className="board-column">
                <h2>{t(`status.step.${step}`)}</h2>
                {(columns.get(step) ?? []).length === 0 && <span className="muted small">{t("features.empty")}</span>}
                {(columns.get(step) ?? []).map(
                  (card: BoardCard): JSX.Element => (
                    <RouteLink
                      key={card.item.feature.id}
                      to={{ page: "feature", featureId: card.item.feature.id, step: null }}
                      navigate={props.navigate}
                      className="board-card"
                    >
                      <span className="board-card-name">{card.item.feature.name}</span>
                      <span className="small muted">{card.productName}</span>
                      <span className="small muted">
                        {t("status.movedBy", { name: card.item.status.changedBy, date: formatDate(card.item.status.changedOn, language) })}
                      </span>
                    </RouteLink>
                  ),
                )}
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
