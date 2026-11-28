import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  NGX_DATA_LAYER,
  NGX_GTAG_FN,
  NGX_WINDOW,
  getGtagFn,
  provideGoogleAnalytics,
  type GtagFn,
} from '@hakimio/ngx-google-analytics';
import { gtmContainerId } from './core/analytics.config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideGoogleAnalytics(gtmContainerId, {
      ga4TagId: gtmContainerId,
      uri: `https://www.googletagmanager.com/gtm.js?id=${gtmContainerId}`,
    }),
    {
      provide: NGX_GTAG_FN,
      useFactory: (): GtagFn | null => {
        const dataLayer = inject(NGX_DATA_LAYER);
        const gtag = getGtagFn(inject(NGX_WINDOW), dataLayer);
        if (!gtag) return null;

        return (command, ...args) => {
          // Bootstrap GTM instead of issuing a GA4 config command with a GTM container ID.
          if (command === 'js') {
            (dataLayer as unknown[]).push({ 'gtm.start': Date.now(), event: 'gtm.js' });
          } else if (command !== 'config') {
            gtag(command, ...args);
          }
        };
      },
    },
  ],
};
