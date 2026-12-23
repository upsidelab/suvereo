import { useNavigate } from "react-router-dom";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";

const api = new ApiClient(authenticationProviderInstance);

export function useSignOut() {
  const navigate = useNavigate();

  return () => {
    // Not awaited: a late answer must not end the session of whoever signs in next.
    void api.logout();
    authenticationProviderInstance.logout();
    navigate("/login");
  };
}
