import { useState } from "react";
import type { JSX } from "react";
import type { User } from "../../src/domain/portfolio.ts";
import type { Portfolio } from "../../src/service/portfolio-service.ts";
import { fetchPortfolio, fetchUsers } from "./api.ts";
import { CompanyPage } from "./components/CompanyPage.tsx";
import { FeatureScreen } from "./components/FeatureScreen.tsx";
import { AllFeatures, FeatureImplementation, NewFeaturePage } from "./components/FeaturesPage.tsx";
import { CompanyGoals } from "./components/CompanyGoals.tsx";
import { CompanyRunway } from "./components/CompanyRunway.tsx";
import { CompanyStatements } from "./components/CompanyStatements.tsx";
import { Placeholder } from "./components/Placeholder.tsx";
import { ProductPage } from "./components/ProductPage.tsx";
import { ExistingProducts, NewProductPage } from "./components/ProductsPage.tsx";
import { Sidebar } from "./components/Sidebar.tsx";
import { SignIn } from "./components/SignIn.tsx";
import { CanEditContext, useLoader, useText } from "./react-helpers.ts";
import type { Loaded, State, Text } from "./react-helpers.ts";
import { useRoute } from "./router.ts";
import type { Navigation, Route } from "./router.ts";
import { forgetUserId, savedUserId, saveUserId } from "./session.ts";
import type { Wire } from "./wire.ts";

// The product: the sign-in screen until someone picks their name, then the
// workspace (PRD 01, R1). The saved sign-in counts only while that user still
// has access: someone the Head of Product removed is sent back to sign in.
export function App(): JSX.Element {
  const users: Loaded<Wire<User[]>> = useLoader(fetchUsers, "users");
  const [userId, setUserId]: State<string> = useState<string>(savedUserId());
  const user: Wire<User> | null = users.data?.find((candidate: Wire<User>): boolean => candidate.id === userId) ?? null;

  function signIn(id: string): void {
    saveUserId(id);
    setUserId(id);
  }

  function signOut(): void {
    forgetUserId();
    setUserId("");
  }

  if (user === null) {
    return <SignIn users={users.data} error={users.error} onSignedIn={signIn} />;
  }
  return <Workspace user={user} users={users.data ?? []} onUsersChanged={users.reload} onSignOut={signOut} />;
}

interface WorkspaceProps {
  user: Wire<User>;
  users: Wire<User[]>;
  onUsersChanged: () => void;
  onSignOut: () => void;
}

// The sidebar beside the open page.
function Workspace(props: WorkspaceProps): JSX.Element {
  const { t }: Text = useText();
  const navigation: Navigation = useRoute();
  // Bumped after a product or feature is added, so the sidebar reloads.
  const [changes, setChanges]: State<number> = useState<number>(0);
  const portfolio: Loaded<Wire<Portfolio>> = useLoader(fetchPortfolio, `portfolio:${changes}`);

  function onPortfolioChanged(): void {
    setChanges((previous: number): number => previous + 1);
  }

  const canEdit: boolean = props.user.role !== "finance";

  return (
    <CanEditContext.Provider value={canEdit}>
    <div className="shell">
      <Sidebar
        route={navigation.route}
        navigate={navigation.navigate}
        user={props.user}
        onSignOut={props.onSignOut}
      />
      <main className="work">
        <div className="page">
          {!canEdit && <p className="notice small">{t("app.readOnly")}</p>}
          {portfolio.error !== null && <p className="error">{t("app.error", { message: portfolio.error })}</p>}
          {portfolio.data === null && portfolio.error === null && <p className="muted">{t("app.loading")}</p>}
          {portfolio.data !== null && (
            <OpenPage
              route={navigation.route}
              navigate={navigation.navigate}
              portfolio={portfolio.data}
              user={props.user}
              users={props.users}
              onPortfolioChanged={onPortfolioChanged}
              onUsersChanged={props.onUsersChanged}
            />
          )}
        </div>
      </main>
    </div>
    </CanEditContext.Provider>
  );
}

interface OpenPageProps {
  route: Route;
  navigate: (route: Route) => void;
  portfolio: Wire<Portfolio>;
  user: Wire<User>;
  users: Wire<User[]>;
  onPortfolioChanged: () => void;
  onUsersChanged: () => void;
}

// The page the address bar names. `key` gives each product and feature its
// own component, so its state starts fresh when another one opens. A subtab
// a later PRD brings shows its placeholder.
function OpenPage(props: OpenPageProps): JSX.Element {
  const route: Route = props.route;
  switch (route.page) {
    case "products":
      if (route.section === "existing") {
        return <ExistingProducts portfolio={props.portfolio} navigate={props.navigate} />;
      }
      if (route.section === "new") {
        return <NewProductPage navigate={props.navigate} onChanged={props.onPortfolioChanged} />;
      }
      return <Placeholder route={route} />;
    case "features":
      if (route.section === "all") {
        return <AllFeatures portfolio={props.portfolio} navigate={props.navigate} />;
      }
      if (route.section === "new") {
        return <NewFeaturePage portfolio={props.portfolio} navigate={props.navigate} onChanged={props.onPortfolioChanged} />;
      }
      if (route.section === "implementation") {
        return <FeatureImplementation portfolio={props.portfolio} navigate={props.navigate} />;
      }
      return <Placeholder route={route} />;
    case "product":
      return (
        <ProductPage
          key={route.productId}
          productId={route.productId}
          navigate={props.navigate}
          onChanged={props.onPortfolioChanged}
        />
      );
    case "feature":
      return (
        <FeatureScreen
          key={route.featureId}
          featureId={route.featureId}
          step={route.step}
          navigate={props.navigate}
          user={props.user}
          companyName={props.portfolio.company?.name ?? null}
          onChanged={props.onPortfolioChanged}
        />
      );
    case "company":
      if (route.section === "goals") {
        return <CompanyGoals user={props.user} />;
      }
      if (route.section === "statements") {
        return <CompanyStatements user={props.user} companyName={props.portfolio.company?.name ?? null} />;
      }
      if (route.section === "runway") {
        return <CompanyRunway companyName={props.portfolio.company?.name ?? null} />;
      }
      if (route.section !== "access") {
        return <Placeholder route={route} />;
      }
      return (
        <CompanyPage company={props.portfolio.company} user={props.user} users={props.users} onUsersChanged={props.onUsersChanged} />
      );
  }
}
