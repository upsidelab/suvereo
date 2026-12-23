import { useSubmit } from "react-router-dom";

/** Goes through the router, so that a page with unsaved changes can ask first. The session ends in the action of /login. */
export function useSignOut() {
  const submit = useSubmit();
  return () => submit(null, { method: "post", action: "/login" });
}
