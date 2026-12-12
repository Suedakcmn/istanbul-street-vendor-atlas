import { queryOptions } from "@tanstack/react-query";
import { getAccountData } from "./account.functions";
import { getVendorDashboard } from "./vendor.functions";

export const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: () => getAccountData(),
  staleTime: 10_000,
});

export const vendorDashboardQuery = queryOptions({
  queryKey: ["vendor-dashboard"],
  queryFn: () => getVendorDashboard(),
  staleTime: 10_000,
});
