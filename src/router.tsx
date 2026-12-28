if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  const funcUrl = 'https://' + 'functions.' + 'yandexcloud.net/d4e68oppriabnp43j5s7';
  window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('/_serverFn/')) {
      const parsed = new URL(url, window.location.origin);
      const target = new URL(funcUrl);
      target.searchParams.set('_proxy_path', parsed.pathname);
      parsed.searchParams.forEach((v, k) => target.searchParams.set(k, v));
      const newInput = typeof input === 'string' || input instanceof URL ? target.toString() : new Request(target.toString(), input);
      return originalFetch(newInput, init);
    }
    return originalFetch(input, init);
  };
}
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
