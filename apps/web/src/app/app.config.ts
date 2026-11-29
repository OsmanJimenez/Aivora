import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAtralume } from '@osmanjimenez/atralume';
import { ATRALUME_BUILTIN_ICONS, provideAtralumeIcons } from '@osmanjimenez/atralume/icon';
import { AIVORA_ICONS } from './core/icons/aivora-icons';
import { routes } from './app.routes';

const builtinIconNames = new Set<string>(ATRALUME_BUILTIN_ICONS.map((i) => i.name));
const AIVORA_MERGED_ICONS = [
  ...ATRALUME_BUILTIN_ICONS,
  ...AIVORA_ICONS.filter((i) => !builtinIconNames.has(i.name)),
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(),
    provideAtralume(),
    provideAtralumeIcons(AIVORA_MERGED_ICONS),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
