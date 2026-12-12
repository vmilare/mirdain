import type { JSX } from "react";
import type { StatementsSource } from "../../../src/service/company-financials-service.ts";
import { formatDate } from "../format.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// Under a Company page's title: which upload its figures come from, and
// whether Finance signed the profile it gives (PRD 02, R7).
export function SourceLine(props: { source: Wire<StatementsSource> | null }): JSX.Element | null {
  const { t, language }: Text = useText();
  const source: Wire<StatementsSource> | null = props.source;
  if (source === null) {
    return null;
  }
  const uploaded: string = t("financials.source", { file: source.fileName, name: source.uploadedBy, date: formatDate(source.uploadedOn, language) });
  if (source.signed !== null && source.signedIsLatest) {
    return (
      <p className="muted small">
        {uploaded} {t("financials.signed", { name: source.signed.signedBy, date: formatDate(source.signed.signedOn, language) })}
      </p>
    );
  }
  return (
    <p className="muted small">
      {uploaded} <strong>{t("financials.notSigned")}</strong>
    </p>
  );
}
