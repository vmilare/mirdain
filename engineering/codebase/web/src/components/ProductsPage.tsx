import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product } from "../../../src/domain/portfolio.ts";
import type { Portfolio, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { addProduct } from "../api.ts";
import { messageOf, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { RouteLink } from "./RouteLink.tsx";

export interface ProductsPageProps {
  portfolio: Wire<Portfolio>;
  navigate: (route: Route) => void;
  onChanged: () => void;
}

// What the company sells (PRD 01, R3), one card per product. Hypothetical
// products (PRD 08) will get their own list.
export function ProductsPage(props: ProductsPageProps): JSX.Element {
  const { t }: Text = useText();
  const [adding, setAdding]: State<boolean> = useState<boolean>(false);
  const companyName: string | undefined = props.portfolio.company?.name;
  const existing: Wire<ProductSummary[]> = props.portfolio.products.filter(
    (summary: Wire<ProductSummary>): boolean => summary.product.kind === "existing",
  );

  function onAdded(product: Wire<Product>): void {
    setAdding(false);
    props.onChanged();
    props.navigate({ page: "product", productId: product.id });
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t("products.title")}</h1>
          <p className="muted">
            {companyName === undefined ? t("products.subtitleNoCompany") : t("products.subtitle", { company: companyName })}
          </p>
        </div>
        {!adding && (
          <button type="button" onClick={(): void => setAdding(true)}>
            {t("products.add")}
          </button>
        )}
      </div>
      {adding && <NewProductForm onAdded={onAdded} onCancel={(): void => setAdding(false)} />}
      {existing.length === 0 && !adding && <p className="muted">{t("products.none")}</p>}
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

interface NewProductFormProps {
  onAdded: (product: Wire<Product>) => void;
  onCancel: () => void;
}

function NewProductForm(props: NewProductFormProps): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [description, setDescription]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      props.onAdded(await addProduct({ name: name, description: description }));
    } catch (caught: unknown) {
      setError(messageOf(caught));
      setSaving(false);
    }
  }

  return (
    <form className="panel form-panel" onSubmit={(event: FormEvent<HTMLFormElement>): void => void onSubmit(event)}>
      <label className="field">
        <span>{t("products.name")}</span>
        <input
          id="new-product-name"
          value={name}
          required
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)}
        />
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
        <button type="button" onClick={props.onCancel}>
          {t("products.cancel")}
        </button>
      </div>
    </form>
  );
}
