import { ORG, OTHER } from "./fixtures";
export const useOrg = () => ({ organization: { id: new URLSearchParams(location.search).get("gate") === "other" ? OTHER : ORG } });