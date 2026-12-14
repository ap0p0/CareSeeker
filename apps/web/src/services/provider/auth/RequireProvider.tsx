import { Navigate, Outlet, useLocation } from "react-router-dom";
import { PROVIDER_ROUTE_PATHS, ProviderRoute } from "../../../routes/enums";
import { ProviderAuthLoadingScreen } from "./ProviderAuthLoadingScreen";
import { useProviderAuth } from "./ProviderAuthContext";

const RequireProvider = () => {
  const location = useLocation();
  const { initialized, providerUser } = useProviderAuth();

  if (!initialized) {
    return <ProviderAuthLoadingScreen />;
  }

  if (!providerUser) {
    return (
      <Navigate
        to={PROVIDER_ROUTE_PATHS[ProviderRoute.Login]}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
};

export default RequireProvider;
