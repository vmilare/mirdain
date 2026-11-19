import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { ImportResult } from "../api.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { describeError } from "./AssumptionForm.tsx";

export interface ExcelImportProps {
  templateUrl: string;
  userName: string;
  upload: (file: File) => Promise<ImportResult>;
  onImported: () => void;
}

// F16: download a template, fill it in Excel, upload it back. The server
// checks every cell and refuses the whole file if one is wrong, naming the
// row and column.
export function ExcelImport(props: ExcelImportProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [message, setMessage]: State<string | null> = useState<string | null>(null);
  const [failed, setFailed]: State<boolean> = useState<boolean>(false);

  async function upload(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file: File | undefined = event.target.files?.[0];
    // Clear the input so choosing the same file again still triggers a change.
    event.target.value = "";
    if (file === undefined) {
      return;
    }
    if (props.userName === "") {
      setFailed(true);
      setMessage(t("app.needName"));
      return;
    }
    try {
      const result: ImportResult = await props.upload(file);
      setFailed(false);
      setMessage(t("excel.imported", { count: result.imported }));
      props.onImported();
    } catch (caught: unknown) {
      setFailed(true);
      setMessage(describeError(caught));
    }
  }

  return (
    <div className="excel-bar small">
      <a href={props.templateUrl}>{t("excel.template")}</a>
      {canEdit && (
        <label className="file-button">
          {t("excel.import")}
          <input type="file" accept=".xlsx" onChange={(event: ChangeEvent<HTMLInputElement>): void => void upload(event)} />
        </label>
      )}
      {message !== null && <span className={failed ? "error" : "muted"}>{message}</span>}
    </div>
  );
}
