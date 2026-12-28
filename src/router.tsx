if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  const gatewayUrl = 'https://' + 'd5dg7sgqt5k510laiucq.c9rejyzt' + '.apigw.yandexcloud.net';
  window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('/_serverFn/')) {
      const pathAndQuery = url.slice(url.indexOf('/_serverFn/'));
      const targetUrl = gatewayUrl + pathAndQuery;
      const newInput = typeof input === 'string' || input instanceof URL ? targetUrl : new Request(targetUrl, input);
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
