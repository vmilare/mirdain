import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Product } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { addFeature } from "../api.ts";
import { messageOf, useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

export interface NewFeatureFormProps {
  // The products a feature can belong to. With one, there's nothing to
  // choose: the form is on that product's page.
  products: Wire<Product[]>;
  onAdded: (view: Wire<FeatureView>) => void;
  // Shown only when the form can be closed (on a product's page).
  onCancel: (() => void) | null;
}

// Creates a feature and its case together (FR9), from two fields: its name
// and a brief description (founder, 2026-11-30). The case's question isn't
// asked: it is always "Is <feature> a good idea, and how do I defend it?",
// in the user's language, so it's written for the PM.
export function NewFeatureForm(props: NewFeatureFormProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const onlyProduct: Wire<Product> | undefined = props.products.length === 1 ? props.products[0] : undefined;
  const [productId, setProductId]: State<string> = useState<string>(onlyProduct?.id ?? "");
  const [name, setName]: State<string> = useState<string>("");
  const [description, setDescription]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      const question: string = t("product.defaultQuestion", { name: name.trim() });
      props.onAdded(await addFeature(productId, { name: name, description: description, question: question }));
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
    <form className="panel form-panel" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      {onlyProduct === undefined && (
        <label className="field">
          <span>{t("features.product")}</span>
          <select
            id="new-feature-product"
            value={productId}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => setProductId(event.target.value)}
          >
            <option value="">{t("features.pickProduct")}</option>
            {props.products.map(
              (product: Wire<Product>): JSX.Element => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ),
            )}
          </select>
        </label>
      )}
      <label className="field">
        <span>{t("product.featureName")}</span>
        <input id="new-feature-name" value={name} required onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
      </label>
      <label className="field">
        <span>{t("product.featureDescription")}</span>
        {/* The sample asks the three things a description should answer:
            what it is, how today's experience changes, and its value. */}
        <textarea
          id="new-feature-description"
          rows={3}
          value={description}
          placeholder={t("product.featureDescriptionSample")}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setDescription(event.target.value)}
        />
      </label>
      {error !== "" && <p className="error">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={saving || name.trim() === "" || productId === ""}>
          {t("product.create")}
        </button>
        {props.onCancel !== null && (
          <button type="button" onClick={props.onCancel}>
            {t("products.cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
