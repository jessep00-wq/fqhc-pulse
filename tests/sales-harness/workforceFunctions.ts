import { request } from "./client";
export const getWorkforceEvidence = () => request("/workforce");
export const getWorkforceAccess = () => request("/workforce-access");
