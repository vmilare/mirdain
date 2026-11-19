import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product } from "../../../src/domain/portfolio.ts";
import type { Portfolio, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { addProduct } from "../api.ts";
import { messageOf, useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { RouteLink } from "./RouteLink.tsx";

export interface ExistingProductsProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
}

// Products › Existing (PRD 01, R3): what the company sells, one card each.
export function ExistingProducts(props: ExistingProductsProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const companyName: string | undefined = props.portfolio.company?.name;
  const existing: Wire<ProductSummary[]> = props.portfolio.products.filter(
    (summary: Wire<ProductSummary>): boolean => summary.product.kind === "existing",
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("nav.section.products.existing")}</h1>
          <p className="muted">
            {companyName === undefined ? t("products.subtitleNoCompany") : t("products.subtitle", { company: companyName })}
          </p>
        </div>
        {canEdit && (
          <button type="button" onClick={(): void => props.navigate({ page: "products", section: "new" })}>
            {t("products.add")}
          </button>
        )}
      </div>
      {existing.length === 0 && <p className="muted">{t("products.none")}</p>}
      <div className="products">
        {existing.map(
          (summary: Wire<ProductSummary>): JSX.Element => (
            <RouteLink
              key={summary.product.id}
              to={{ page: "product", productId: summary.product.id }}
              navigate={props.navigate}
              className="product"
            >
              <h2>{summary.product.name}</h2>
              {summary.product.description !== "" && <p className="muted small">{summary.product.description}</p>}
              <span className="small muted">
                {summary.features.length === 0
                  ? t("products.noFeatures")
                  : t("products.featureCount", { count: summary.features.length })}
              </span>
            </RouteLink>
          ),
        )}
      </div>
    </div>
  );
}

export interface NewProductPageProps {
  navigate: (route: Route) => void;
  onChanged: () => void;
}

// Products › New product: a product the company sells today. Hypothetical
// products get their own form with PRD 08.
export function NewProductPage(props: NewProductPageProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [name, setName]: State<string> = useState<string>("");
  const [description, setDescription]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      const product: Wire<Product> = await addProduct({ name: name, description: description });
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
