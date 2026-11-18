import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product } from "../../../src/domain/portfolio.ts";
import type { FeatureSummary, FeatureView, ProductSummary } from "../../../src/service/portfolio-service.ts";
import { addFeature, fetchProduct, renameProduct } from "../api.ts";
import { formatDate } from "../format.ts";
import { messageOf, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { StepMeter } from "./Journey.tsx";
import { MetricsSection } from "./MetricsSection.tsx";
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
    props.navigate({ page: "feature", featureId: view.feature.id });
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
      <MetricsSection productId={summary.product.id} />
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
          <RouteLink to={{ page: "products" }} navigate={props.navigate}>
            {t("nav.products")}
          </RouteLink>
          {" /"}
        </p>
        <h1>{props.product.name}</h1>
        {props.product.description !== "" && <p className="muted">{props.product.description}</p>}
      </div>
      <button type="button" onClick={(): void => setEditing(true)}>
        {t("product.rename")}
      </button>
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
  const features: Wire<FeatureSummary[]> = props.summary.features;

  return (
    <section className="stack-tight">
      <div className="section-head">
        <div>
          <h2>{t("product.features")}</h2>
          <p className="small muted">{t("product.featuresSub")}</p>
        </div>
        {!adding && (
          <button className="primary" type="button" onClick={(): void => setAdding(true)}>
            {t("product.addFeature")}
          </button>
        )}
      </div>
      {adding && (
        <NewFeatureForm productId={props.summary.product.id} onAdded={props.onAdded} onCancel={(): void => setAdding(false)} />
      )}
      {features.length === 0 && !adding && <p className="muted">{t("product.noFeatures")}</p>}
      <div className="features">
        {features.map(
          (item: Wire<FeatureSummary>): JSX.Element => (
            <div key={item.feature.id} className="feature">
              <div className="feature-text">
                <h3>
                  <RouteLink to={{ page: "feature", featureId: item.feature.id }} navigate={props.navigate}>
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
  );
}

interface NewFeatureFormProps {
  productId: string;
  onAdded: (view: Wire<FeatureView>) => void;
  onCancel: () => void;
}

// Creates the feature and its case together (FR9). The question is optional
// here: left empty, it becomes "Is <feature> a good idea, and how do I
// defend it?" in the user's language.
function NewFeatureForm(props: NewFeatureFormProps): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [description, setDescription]: State<string> = useState<string>("");
  const [question, setQuestion]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);
  const proposedQuestion: string = t("product.defaultQuestion", { name: name.trim() });

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      const finalQuestion: string = question.trim() === "" ? proposedQuestion : question;
      props.onAdded(await addFeature(props.productId, { name: name, description: description, question: finalQuestion }));
    } catch (caught: unknown) {
      setError(messageOf(caught));
      setSaving(false);
    }
  }

  return (
    <form className="panel form-panel" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label className="field">
        <span>{t("product.featureName")}</span>
        <input id="new-feature-name" value={name} required onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
      </label>
      <label className="field">
        <span>{t("product.featureDescription")}</span>
        <textarea
          id="new-feature-description"
          value={description}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setDescription(event.target.value)}
        />
      </label>
      <label className="field">
        <span>{t("product.question")}</span>
        <input
          id="new-feature-question"
          value={question}
          placeholder={name.trim() === "" ? "" : proposedQuestion}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setQuestion(event.target.value)}
        />
      </label>
      {error !== "" && <p className="error">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={saving || name.trim() === ""}>
          {t("product.create")}
        </button>
        <button type="button" onClick={props.onCancel}>
          {t("products.cancel")}
        </button>
      </div>
    </form>
  );
}
