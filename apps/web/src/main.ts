import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

// Limpieza automática de Service Workers / cachés PWA heredados para evitar bundles obsoletos
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => undefined);
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ngsw:')).map((k) => caches.delete(k))))
      .catch(() => undefined);
  }
}

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
