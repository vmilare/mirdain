import type { JSX } from "react";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStep, Product } from "../../../src/domain/portfolio.ts";
import type { FeatureSummary, FeatureView, Portfolio, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { StepMeter } from "./Journey.tsx";
import { NewFeatureForm } from "./NewFeatureForm.tsx";
import { RouteLink } from "./RouteLink.tsx";

// The Features tab (decision log, 2026-11-17): every feature, a new one,
// and where each is between idea and the CFO's approval.

export interface FeaturesPageProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
}

// Features › All features: grouped by the product each belongs to.
export function AllFeatures(props: FeaturesPageProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const withFeatures: Wire<ProductSummary[]> = props.portfolio.products.filter(
    (summary: Wire<ProductSummary>): boolean => summary.features.length > 0,
  );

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
      {withFeatures.length === 0 && <p className="muted">{t("features.none")}</p>}
      {withFeatures.map(
        (summary: Wire<ProductSummary>): JSX.Element => (
          <section key={summary.product.id} className="stack-tight">
            <h2 className="group-title">
              <RouteLink to={{ page: "product", productId: summary.product.id }} navigate={props.navigate}>
                {summary.product.name}
              </RouteLink>
            </h2>
            <div className="features">
              {summary.features.map(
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
                        <span>
                          {t("product.proposedBy", { name: item.feature.createdBy, date: formatDate(item.feature.createdOn, language) })}
                        </span>
                      </div>
                    </div>
                  </div>
                ),
              )}
            </div>
          </section>
        ),
      )}
    </div>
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
