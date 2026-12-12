import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product, ProductKind } from "../../../src/domain/portfolio.ts";
import type { Portfolio } from "../../../src/service/portfolio-service.ts";
import type { ProductCard, ProductsOverview } from "../../../src/service/product-overview-service.ts";
import { addProduct, fetchProductsOverview } from "../api.ts";
import { formatDate, formatMoneyCompact, formatMonth } from "../format.ts";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStep } from "../../../src/domain/portfolio.ts";
import { StepMeter } from "./Journey.tsx";
import { messageOf, useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { RouteLink } from "./RouteLink.tsx";

export interface AllProductsProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
}

// Products › All products (founder, 2026-12-04), like Features: the
// products sold today, each with its own P&L of the last twelve months and
// its features, and the products not sold yet (PRD 08), still in analysis.
export function AllProducts(props: AllProductsProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const companyName: string | undefined = props.portfolio.company?.name;
  const loaded: Loaded<Wire<ProductsOverview>> = useLoader((): Promise<Wire<ProductsOverview>> => fetchProductsOverview(), `products-overview:${props.portfolio.products.length}`);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("nav.section.products.all")}</h1>
          <p className="muted">{companyName === undefined ? t("products.subtitleNoCompany") : t("products.subtitle", { company: companyName })}</p>
        </div>
        {canEdit && (
          <button type="button" className="primary" onClick={(): void => props.navigate({ page: "products", section: "new" })}>
            {t("products.add")}
          </button>
        )}
      </div>
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {loaded.data !== null && (
        <>
          <ProductBlock title={t("products.blocks.existing", { count: loaded.data.existing.length })} sub={t("products.blocks.existingSub")} none={t("products.none")} cards={loaded.data.existing} navigate={props.navigate} />
          <ProductBlock
            title={t("products.blocks.hypothetical", { count: loaded.data.hypothetical.length })}
            sub={t("products.blocks.hypotheticalSub")}
            none={t("products.blocks.hypotheticalNone")}
            cards={loaded.data.hypothetical}
            navigate={props.navigate}
          />
        </>
      )}
    </div>
  );
}

interface ProductBlockProps {
  title: string;
  sub: string;
  none: string;
  cards: Wire<ProductCard>[];
  navigate: (route: Route) => void;
}

function ProductBlock(props: ProductBlockProps): JSX.Element {
  return (
    <section className="panel stack-tight features-block">
      <div>
        <h2>{props.title}</h2>
        <p className="small muted">{props.sub}</p>
      </div>
      {props.cards.length === 0 && <p className="small muted">{props.none}</p>}
      <div className="products">
        {props.cards.map(
          (card: Wire<ProductCard>): JSX.Element => (
            <ProductCardView key={card.product.id} card={card} navigate={props.navigate} />
          ),
        )}
      </div>
    </section>
  );
}

function ProductCardView(props: { card: Wire<ProductCard>; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const card: Wire<ProductCard> = props.card;
  const pnl: Wire<ProductCard>["lastTwelveMonths"] = card.lastTwelveMonths;
  return (
    <RouteLink to={{ page: "product", productId: card.product.id }} navigate={props.navigate} className="product">
      <h2>{card.product.name}</h2>
      {card.product.description !== "" && <p className="muted small">{card.product.description}</p>}
      {pnl !== null && (
        <p className="small">
          {t("products.card.pnl", {
            month: formatMonth(pnl.toMonth, language),
            revenue: formatMoneyCompact(pnl.netRevenue, language),
            contribution: formatMoneyCompact(pnl.contribution, language),
          })}
        </p>
      )}
      <span className="small muted">
        {t("products.card.features", { inAnalysis: card.features.inAnalysis, analyzed: card.features.analyzed, inForecast: card.features.inForecast })}
      </span>
      {card.features.inForecast > 0 && <span className="small muted">{t("products.card.forecast", { money: formatMoneyCompact(card.forecastNetProfit, language) })}</span>}
      {card.launch !== null && (
        <span className="stack-tight">
          <span className="small muted">{t("products.card.launch")}</span>
          <StepMeter status={card.launch.status} />
        </span>
      )}
      {card.lines.accepted + card.lines.proposed > 0 && (
        <span className="small muted">{t("products.card.lines", { accepted: card.lines.accepted, proposed: card.lines.proposed })}</span>
      )}
    </RouteLink>
  );
}

// Products › Implementation (PRD 08, R3): the products not sold yet, by
// the step their launch case has reached, like Features › Implementation.
export function ProductImplementation(props: AllProductsProps): JSX.Element {
  const { t, language }: Text = useText();
  const loaded: Loaded<Wire<ProductsOverview>> = useLoader((): Promise<Wire<ProductsOverview>> => fetchProductsOverview(), `products-board:${props.portfolio.products.length}`);
  const cards: Wire<ProductCard>[] = loaded.data?.hypothetical ?? [];
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("products.implementationTitle")}</h1>
          <p className="muted">{t("products.implementationSubtitle")}</p>
        </div>
      </div>
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      <div className="board-scroll">
        <div className="board">
          {IMPLEMENTATION_STEPS.map(
            (step: ImplementationStep): JSX.Element => {
              const inStep: Wire<ProductCard>[] = cards.filter((card: Wire<ProductCard>): boolean => card.launch?.status.step === step);
              return (
                <div key={step} className="board-column">
                  <h2>{t(`status.step.${step}`)}</h2>
                  {inStep.length === 0 && <span className="muted small">{t("features.empty")}</span>}
                  {inStep.map(
                    (card: Wire<ProductCard>): JSX.Element => (
                      <RouteLink key={card.product.id} to={{ page: "product", productId: card.product.id }} navigate={props.navigate} className="board-card">
                        <span className="board-card-name">{card.product.name}</span>
                        {card.launch !== null && (
                          <span className="small muted">{t("status.movedBy", { name: card.launch.status.changedBy, date: formatDate(card.launch.status.changedOn, language) })}</span>
                        )}
                      </RouteLink>
                    ),
                  )}
                </div>
              );
            },
          )}
        </div>
      </div>
    </div>
  );
}

export interface NewProductPageProps {
  navigate: (route: Route) => void;
  onChanged: () => void;
}

// Products › New product: one the company sells today, or one it doesn't
// sell yet (PRD 08), which starts in analysis.
export function NewProductPage(props: NewProductPageProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [name, setName]: State<string> = useState<string>("");
  const [description, setDescription]: State<string> = useState<string>("");
  const [kind, setKind]: State<ProductKind> = useState<ProductKind>("existing");
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      const product: Wire<Product> = await addProduct({ name: name, description: description }, kind);
      props.onChanged();
      props.navigate({ page: "product", productId: product.id });
    } catch (caught: unknown) {
      setError(messageOf(caught));
      setSaving(false);
    }
  }

  // Finance only reads: no form to offer.
  if (!canEdit) {
    return null;
  }
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("products.newTitle")}</h1>
          <p className="muted">{t("products.newSubtitle")}</p>
        </div>
      </div>
      <form className="panel form-panel" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
        <fieldset className="field kind-choice">
          <legend>{t("products.kind.label")}</legend>
          <label>
            <input type="radio" name="kind" checked={kind === "existing"} onChange={(): void => setKind("existing")} />
            {t("products.kind.existing")}
          </label>
          <label>
            <input type="radio" name="kind" checked={kind === "hypothetical"} onChange={(): void => setKind("hypothetical")} />
            {t("products.kind.hypothetical")}
          </label>
        </fieldset>
        <label className="field">
          <span>{t("products.name")}</span>
          <input id="new-product-name" value={name} required onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("products.description")}</span>
          <input
            id="new-product-description"
            value={description}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => setDescription(event.target.value)}
          />
        </label>
        {error !== "" && <p className="error">{error}</p>}
        <div className="actions">
          <button className="primary" type="submit" disabled={saving || name.trim() === ""}>
            {t("products.create")}
          </button>
        </div>
      </form>
    </div>
  );
}
