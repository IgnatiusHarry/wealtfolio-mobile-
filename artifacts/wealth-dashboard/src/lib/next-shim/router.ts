import { useLocation } from "wouter";

function normalize(url: any): string {
  if (typeof url === "string") return url;
  if (url && typeof url === "object") return url.pathname || url.href || "/";
  return "/";
}

export function useRouter() {
  const [location, navigate] = useLocation();
  let query: Record<string, string> = {};
  try {
    query = Object.fromEntries(new URLSearchParams(window.location.search));
  } catch {
    query = {};
  }
  return {
    pathname: location,
    asPath: location + (window.location.search || ""),
    route: location,
    query,
    isReady: true,
    push: (url: any) => {
      navigate(normalize(url));
      return Promise.resolve(true);
    },
    replace: (url: any) => {
      navigate(normalize(url), { replace: true });
      return Promise.resolve(true);
    },
    back: () => window.history.back(),
    reload: () => window.location.reload(),
    prefetch: () => Promise.resolve(),
    beforePopState: () => {},
    events: { on: () => {}, off: () => {}, emit: () => {} },
  };
}

export default { useRouter };
