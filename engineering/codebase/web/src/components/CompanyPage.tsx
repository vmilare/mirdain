import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Company, User, UserRole } from "../../../src/domain/portfolio.ts";
import { addUser, removeUser } from "../api.ts";
import { formatDate } from "../format.ts";
import { messageOf, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { Avatar } from "./Avatar.tsx";

export interface CompanyPageProps {
  company: Wire<Company> | null;
  user: Wire<User>;
  users: Wire<User[]>;
  onUsersChanged: () => void;
}

// The company's financial pieces, specified in PRD 02. Until company setup
// is built, each has its place here and says what will fill it.
type SetupSection = "statements" | "runway" | "proForma" | "goals" | "importExport";

const SETUP_SECTIONS: SetupSection[] = ["statements", "runway", "proForma", "goals", "importExport"];

// The company (PRD 01, R6 and R15): who it is, who has access, and the
// places company setup (PRD 02) will fill.
export function CompanyPage(props: CompanyPageProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{props.company?.name ?? t("company.title")}</h1>
          {props.company === null && <p className="muted">{t("company.notSetUp")}</p>}
        </div>
      </div>
      <div className="cols-even">
        {props.company !== null && <About company={props.company} />}
        <Access user={props.user} users={props.users} onChanged={props.onUsersChanged} />
        <div className="panel placeholder stack-tight">
          <div>
            <h2>{t("company.financials")}</h2>
            <p className="small muted">{t("company.comesWithSetup")}</p>
          </div>
          <ul className="list-plain muted">
            {SETUP_SECTIONS.map(
              (section: SetupSection): JSX.Element => (
                <li key={section}>{t(`company.sections.${section}`)}</li>
              ),
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

interface AboutProps {
  company: Wire<Company>;
}

function About(props: AboutProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="panel stack-tight">
      <h2>{t("company.about")}</h2>
      <dl className="dl">
        <dt>{t("company.name")}</dt>
        <dd>{props.company.name}</dd>
        <dt>{t("company.legalType")}</dt>
        <dd>{props.company.legalType}</dd>
      </dl>
    </div>
  );
}

interface AccessProps {
  user: Wire<User>;
  users: Wire<User[]>;
  onChanged: () => void;
}

// R15: everyone sees who has access; only the administrator sees the
// buttons. The API refuses anyone else anyway (403), so hiding the buttons
// is about not offering what won't work, not about security.
function Access(props: AccessProps): JSX.Element {
  const { t }: Text = useText();
  const isAdministrator: boolean = props.user.role === "administrator";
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
              canRemove={isAdministrator}
              onRemoved={props.onChanged}
              onError={setError}
            />
          ),
        )}
      </ul>
      {error !== "" && <p className="error">{error}</p>}
      {isAdministrator && <AddUserForm onAdded={props.onChanged} />}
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

interface AddUserFormProps {
  onAdded: () => void;
}

function AddUserForm(props: AddUserFormProps): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [role, setRole]: State<UserRole> = useState<UserRole>("member");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await addUser(name, role);
      setName("");
      setRole("member");
      setError("");
      props.onAdded();
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
  }

  function changeRole(event: ChangeEvent<HTMLSelectElement>): void {
    setRole(event.target.value === "administrator" ? "administrator" : "member");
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
            <option value="member">{t("role.member")}</option>
            <option value="administrator">{t("role.administrator")}</option>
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
