import { queryOptions } from "@tanstack/react-query";
import { getPublicVendor, listPublicVendors } from "./public-tabla.functions";

export const publicVendorsQuery = queryOptions({
  queryKey: ["public-vendors"],
  queryFn: () => listPublicVendors(),
  staleTime: 20_000,
});

export function publicVendorQuery(vendorId: string) {
  return queryOptions({
    queryKey: ["public-vendor", vendorId],
    queryFn: () => getPublicVendor({ data: { vendorId } }),
    staleTime: 20_000,
  });
}
