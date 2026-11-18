import { useState } from "react";
import type { FormEvent, JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { Avatar } from "./Avatar.tsx";

export interface SignInProps {
  // null while loading.
  users: Wire<User[]> | null;
  error: string | null;
  onSignedIn: (userId: string) => void;
}

// Sign-in by picking your name (decision log, 2026-11-12; passwords come
// last). After the approved mock: the people as a list, one button.
export function SignIn(props: SignInProps): JSX.Element {
  const { t }: Text = useText();
  const [chosenId, setChosenId]: State<string> = useState<string>("");
  const list: Wire<User[]> = props.users ?? [];

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (chosenId !== "") {
      props.onSignedIn(chosenId);
    }
  }

  return (
    <div className="login">
      <form className="panel" onSubmit={onSubmit}>
        <div className="brand">
          <img className="brand-mark on-light" src="/brand/mirdain-symbol.svg" alt="" />
          <img className="brand-mark on-dark" src="/brand/mirdain-symbol-reversed.svg" alt="" />
          <span>{APP_NAME}</span>
        </div>
        <h1>{t("signIn.title", { app: APP_NAME })}</h1>
        {props.error !== null && <p className="error">{t("app.error", { message: props.error })}</p>}
        {props.users === null && props.error === null && <p className="muted">{t("app.loading")}</p>}
        {props.users !== null && list.length === 0 && <p className="muted">{t("signIn.noUsers")}</p>}
        {list.length > 0 && (
          <>
            <span className="muted">{t("signIn.pick")}</span>
            <div className="people" role="group" aria-label={t("signIn.pick")}>
              {list.map(
                (user: Wire<User>): JSX.Element => (
                  <button
                    key={user.id}
                    type="button"
                    className="person"
                    aria-pressed={user.id === chosenId}
                    onClick={(): void => setChosenId(user.id)}
                  >
                    <Avatar name={user.name} />
                    <span>{user.name}</span>
                    {user.role === "administrator" && <span className="role">{t("role.administrator")}</span>}
                  </button>
                ),
              )}
            </div>
            <button className="primary" type="submit" disabled={chosenId === ""}>
              {t("signIn.button")}
            </button>
          </>
        )}
        <p className="small muted">{t("signIn.note")}</p>
      </form>
    </div>
  );
}
