import { request } from "./client";
export const getSalesInbound = () => request("/inbound");
export const getSalesAccounts = () => request("/accounts");
export const mutateSales = ({ data }: { data: unknown }) =>
  request("/mutate", data);
export const getApprovedOutreach = ({ data }: { data: unknown }) =>
  request("/approved", data);
export const getOutreachStatus = () => request("/outreach-status");
export const sendApprovedOutreach = ({ data }: { data: unknown }) =>
  request("/send", data);
export const promoteSalesLead = ({ data }: { data: unknown }) =>
  request("/promote", data);
