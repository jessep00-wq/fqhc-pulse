export const useUserRole = () => ({
  isFounderAdmin: localStorage.getItem("fixture_role") === "founder",
  loading: false,
});
