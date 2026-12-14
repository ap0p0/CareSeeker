import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * List filters that live in the URL, so other pages (the dashboard) can
 * link to a filtered list, reloading keeps the view, and the link can be
 * shared.
 *
 * `parse` reads the filters from the search params, `serialize` writes
 * them back (leaving unrelated params alone); both must be stable
 * (module-level) functions. The latest filters are also kept in a ref and
 * merged synchronously: React Router hands `setSearchParams` the params of
 * the last committed render, so two quick updates (choose a filter, type a
 * search) would otherwise lose each other.
 */
export const useUrlFilters = <Filters extends object>(
  parse: (params: URLSearchParams) => Filters,
  serialize: (params: URLSearchParams, filters: Filters) => URLSearchParams,
) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parse(searchParams), [parse, searchParams]);
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filters;
  }, [filters]);

  const updateFilters = useCallback(
    (next: Partial<Filters>) => {
      latest.current = { ...latest.current, ...next };
      setSearchParams((params) => serialize(params, latest.current), {
        replace: true,
      });
    },
    [serialize, setSearchParams],
  );

  return [filters, updateFilters] as const;
};
