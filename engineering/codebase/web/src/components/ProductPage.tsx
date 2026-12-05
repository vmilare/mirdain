import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product } from "../../../src/domain/portfolio.ts";
import type { AnalyzedFeature, FeatureOverview, ProductFeatures } from "../../../src/service/feature-overview-service.ts";
import type { FeatureSummary, FeatureView, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { fetchFeatureOverview, fetchProduct, renameProduct } from "../api.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { messageOf, useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { StepMeter } from "./Journey.tsx";
import { MetricsSection } from "./MetricsSection.tsx";
import { LaunchPlanPanel } from "./LaunchPlanPanel.tsx";
import { AnalyzedCard } from "./FeaturesPage.tsx";
import { NewFeatureForm } from "./NewFeatureForm.tsx";
import { ProductPnlPanel } from "./ProductPnlPanel.tsx";
import { ProductLinesPanel } from "./ProductLinesPanel.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface ProductPageProps {
  productId: string;
  navigate: (route: Route) => void;
  onChanged: () => void;
}

// One product (PRD 01, R3 to R5): its name, then the features proposed
// for it. Each feature opens its own case.
export function ProductPage(props: ProductPageProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const loaded: Loaded<Wire<ProductSummary>> = useLoader(
    (): Promise<Wire<ProductSummary>> => fetchProduct(props.productId),
    `${props.productId}:${round}`,
  );

  function onRenamed(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  function onFeatureAdded(view: Wire<FeatureView>): void {
    props.onChanged();
    props.navigate({ page: "feature", featureId: view.feature.id, step: null });
  }

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const summary: Wire<ProductSummary> = loaded.data;

  return (
    <div className="stack">
      <ProductHead product={summary.product} navigate={props.navigate} onRenamed={onRenamed} />
      <ProductPnlPanel productId={summary.product.id} sold={summary.product.kind === "existing"} />
      {summary.product.kind === "existing" && <MetricsSection productId={summary.product.id} picking={null} />}
      {summary.product.kind === "hypothetical" && <LaunchPlanPanel productId={summary.product.id} onChanged={(): void => undefined} />}
      <ProductLinesPanel productId={summary.product.id} />
      <FeatureList summary={summary} navigate={props.navigate} onAdded={onFeatureAdded} />
    </div>
  );
}

interface ProductHeadProps {
  product: Wire<Product>;
  navigate: (route: Route) => void;
  onRenamed: () => void;
}

function ProductHead(props: ProductHeadProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [editing, setEditing]: State<boolean> = useState<boolean>(false);
  const [name, setName]: State<string> = useState<string>(props.product.name);
  const [description, setDescription]: State<string> = useState<string>(props.product.description);
  const [error, setError]: State<string> = useState<string>("");

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await renameProduct(props.product.id, { name: name, description: description });
      setEditing(false);
      setError("");
      props.onRenamed();
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
  }

  if (editing) {
    return (
      <form className="panel form-panel" onSubmit={(event: FormEvent<HTMLFormElement>): void => void save(event)}>
        <label className="field">
          <span>{t("products.name")}</span>
          <input id="product-name" value={name} onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("products.description")}</span>
          <input
            id="product-description"
            value={description}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => setDescription(event.target.value)}
          />
        </label>
        {error !== "" && <p className="error">{error}</p>}
        <div className="actions">
          <button className="primary" type="submit" disabled={name.trim() === ""}>
            {t("product.save")}
          </button>
          <button type="button" onClick={(): void => setEditing(false)}>
            {t("products.cancel")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="page-head">
      <div>
        <p className="crumbs">
          <RouteLink to={{ page: "products", section: "all" }} navigate={props.navigate}>
            {t("nav.products")}
          </RouteLink>
          {" / "}
          <RouteLink to={{ page: "products", section: "all" }} navigate={props.navigate}>
            {t("nav.section.products.all")}
          </RouteLink>
          {" /"}
        </p>
        <h1>{props.product.name}</h1>
        {props.product.description !== "" && <p className="muted">{props.product.description}</p>}
      </div>
      {canEdit && (
        <button type="button" onClick={(): void => setEditing(true)}>
          {t("product.rename")}
        </button>
      )}
    </div>
  );
}

interface FeatureListProps {
  summary: Wire<ProductSummary>;
  navigate: (route: Route) => void;
  onAdded: (view: Wire<FeatureView>) => void;
}

function FeatureList(props: FeatureListProps): JSX.Element {
  const { t, language }: Text = useText();
  const [adding, setAdding]: State<boolean> = useState<boolean>(false);
  const canEdit: boolean = useCanEdit();
  const features: Wire<FeatureSummary[]> = props.summary.features;

  return (
    <section className="stack-tight">
      <div className="section-head">
        <div>
          <h2>{t("product.features")}</h2>
          <p className="small muted">{t("product.featuresSub")}</p>
        </div>
        {canEdit && !adding && (
          <button className="primary" type="button" onClick={(): void => setAdding(true)}>
            {t("product.addFeature")}
          </button>
        )}
      </div>
      {adding && (
        <NewFeatureForm products={[props.summary.product]} onAdded={props.onAdded} onCancel={(): void => setAdding(false)} />
      )}
      {features.length === 0 && !adding && <p className="muted">{t("product.noFeatures")}</p>}
      {features.length > 0 && <FeatureBlocks productId={props.summary.product.id} features={features} navigate={props.navigate} />}
    </section>
  );
}

// The product's features in two groups, as in Features › All features
// (founder, 2026-12-04): in analysis (no pitch frozen) and analyzed (with
// the base case and whether it's in the company forecast).
function FeatureBlocks(props: { productId: string; features: Wire<FeatureSummary[]>; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const loaded: Loaded<Wire<FeatureOverview>> = useLoader((): Promise<Wire<FeatureOverview>> => fetchFeatureOverview(), `product-features:${props.productId}:${props.features.length}`);
  const own: Wire<ProductFeatures> | undefined = loaded.data?.products.find((item: Wire<ProductFeatures>): boolean => item.product.id === props.productId);
  if (own === undefined) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  return (
    <div className="stack-tight">
      <h3 className="group-title">
        {t("features.inAnalysis.title", { count: own.inAnalysis.length })}
      </h3>
      {own.inAnalysis.length === 0 && <p className="small muted">{t("features.inAnalysis.none")}</p>}
      <div className="features">
        {own.inAnalysis.map(
          (item: Wire<FeatureSummary>): JSX.Element => (
            <div key={item.feature.id} className="feature">
              <div className="feature-text">
                <h3>
                  <RouteLink to={{ page: "feature", featureId: item.feature.id, step: null }} navigate={props.navigate}>
                    {item.feature.name}
                  </RouteLink>
                </h3>
                <div className="meta">
                  <StepMeter status={item.status} />
                  <span>{t("product.proposedBy", { name: item.feature.createdBy, date: formatDate(item.feature.createdOn, language) })}</span>
                </div>
              </div>
            </div>
          ),
        )}
      </div>
      <h3 className="group-title">
        {t("features.analyzed.title", { count: own.analyzed.length })}
        {own.analyzed.length > 0 && (
          <span className="small muted">
            {" · "}
            {t("features.analyzed.total", {
              count: own.analyzed.length,
              money: formatMoneyCompact(own.analyzedNetProfit, language),
              forecast: formatMoneyCompact(own.forecastNetProfit, language),
            })}
          </span>
        )}
      </h3>
      {own.analyzed.length === 0 && <p className="small muted">{t("features.analyzed.none")}</p>}
      <div className="features">
        {own.analyzed.map(
          (feature: Wire<AnalyzedFeature>): JSX.Element => (
            <AnalyzedCard key={feature.feature.id} feature={feature} navigate={props.navigate} />
          ),
        )}
      </div>
    </div>
  );
}
