import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { User, UserRole } from "../../../src/domain/portfolio.ts";
import { addUser, removeUser } from "../api.ts";
import { formatDate } from "../format.ts";
import { messageOf, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { Avatar } from "./Avatar.tsx";

export interface SettingsUsersProps {
  companyName: string | null;
  user: Wire<User>;
  users: Wire<User[]>;
  onUsersChanged: () => void;
}

// Settings › Users (PRD 01, R15; decision log 2026-12-03): who uses the app
// and in which role. Everyone sees the list; only the Head of Product adds
// and removes people. Until 2026-12-03 this was Company › Access.
export function SettingsUsers(props: SettingsUsersProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{t("nav.settings")}</p>
          <h1>{t("nav.section.settings.users")}</h1>
          <p className="muted">{t("settings.usersSub", { app: APP_NAME, company: props.companyName ?? t("company.title") })}</p>
        </div>
      </div>
      <Access user={props.user} users={props.users} onChanged={props.onUsersChanged} />
    </div>
  );
}

interface AccessProps {
  user: Wire<User>;
  users: Wire<User[]>;
  onChanged: () => void;
}

// R15: everyone sees who has access; only the Head of Product sees the
// buttons. The API refuses anyone else anyway (403), so hiding the buttons
// is about not offering what won't work, not about security.
function Access(props: AccessProps): JSX.Element {
  const { t }: Text = useText();
  const isHeadOfProduct: boolean = props.user.role === "head-of-product";
  const [error, setError]: State<string> = useState<string>("");

  return (
    <div className="panel stack-tight">
      <div>
        <h2>{t("company.users")}</h2>
        <p className="small muted">{t("company.usersSub")}</p>
      </div>
      <ul className="list-plain">
        {props.users.map(
          (person: Wire<User>): JSX.Element => (
            <UserRow
              key={person.id}
              person={person}
              isMe={person.id === props.user.id}
              canRemove={isHeadOfProduct}
              onRemoved={props.onChanged}
              onError={setError}
            />
          ),
        )}
      </ul>
      {error !== "" && <p className="error">{error}</p>}
      {isHeadOfProduct && <AddUserForm onAdded={props.onChanged} />}
    </div>
  );
}

interface UserRowProps {
  person: Wire<User>;
  isMe: boolean;
  canRemove: boolean;
  onRemoved: () => void;
  onError: (message: string) => void;
}

// Removing asks once more, in the row itself: the person loses access.
function UserRow(props: UserRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const [asking, setAsking]: State<boolean> = useState<boolean>(false);

  async function confirmRemove(): Promise<void> {
    try {
      await removeUser(props.person.id);
      props.onError("");
      props.onRemoved();
    } catch (caught: unknown) {
      props.onError(messageOf(caught));
      setAsking(false);
    }
  }

  return (
    <li className="user-row">
      <span className="who">
        <Avatar name={props.person.name} />
        <span className="stack-none">
          <span>
            {props.person.name}
            {props.isMe && <span className="muted"> ({t("company.you")})</span>}
          </span>
          <span className="small muted">
            {t(`role.${props.person.role}`)} · {t("product.addedBy", { name: props.person.addedBy, date: formatDate(props.person.addedOn, language) })}
          </span>
        </span>
      </span>
      {props.canRemove && !asking && (
        <button type="button" className="ghost" onClick={(): void => setAsking(true)}>
          {t("company.remove")}
        </button>
      )}
      {asking && (
        <span className="confirm">
          <span className="small">{t("company.removeAsk", { name: props.person.name })}</span>
          <button type="button" className="primary" onClick={(): void => void confirmRemove()}>
            {t("company.remove")}
          </button>
          <button type="button" onClick={(): void => setAsking(false)}>
            {t("company.cancel")}
          </button>
        </span>
      )}
    </li>
  );
}

// The roles a new user can get, in the order the list shows them.
const ROLES: UserRole[] = ["pm", "head-of-product", "finance"];

interface AddUserFormProps {
  onAdded: () => void;
}

function AddUserForm(props: AddUserFormProps): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [role, setRole]: State<UserRole> = useState<UserRole>("pm");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await addUser(name, role);
      setName("");
      setRole("pm");
      setError("");
      props.onAdded();
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
  }

  function changeRole(event: ChangeEvent<HTMLSelectElement>): void {
    const picked: UserRole | undefined = ROLES.find((candidate: UserRole): boolean => candidate === event.target.value);
    setRole(picked ?? "pm");
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <h3>{t("company.addUser")}</h3>
      <div className="form-row-inline">
        <label className="field grow">
          <span>{t("company.userName")}</span>
          <input id="new-user-name" value={name} onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("company.userRole")}</span>
          <select id="new-user-role" value={role} onChange={changeRole}>
            {ROLES.map(
              (option: UserRole): JSX.Element => (
                <option key={option} value={option}>
                  {t(`role.${option}`)}
                </option>
              ),
            )}
          </select>
        </label>
        <button className="primary" type="submit" disabled={name.trim() === ""}>
          {t("company.add")}
        </button>
      </div>
      {error !== "" && <p className="error">{error}</p>}
    </form>
  );
}
