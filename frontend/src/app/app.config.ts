import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { routes } from './app.routes';

/**
 * F-004: indigo/purple theme derived from the owner-provided reference UI
 * (docs/styling-reference-F-004.png).
 *
 * Primary scale anchor #5B67D6 was pixel-sampled from the reference button
 * fill (regions ~x237,y159 and ~x87,y146; 10,689 px band dominant). Lighter
 * and darker steps are linear-RGB mixes toward white/black from that anchor.
 * WCAG AA (computed): white on 500 = 4.82:1, on 600 = 5.56:1,
 * on 700 = 6.48:1 — all pass the 4.5:1 text bar.
 */
const INDIGO_SCALE = {
  50: '#F9F9FD',
  100: '#F1F2FA',
  200: '#E3E4F5',
  300: '#CFD1EF',
  400: '#A1A5E2',
  500: '#5B67D6',
  600: '#535EC5',
  700: '#4B55B2',
  800: '#424C9F',
  900: '#3A438E',
  950: '#2D3671',
} as const;

/**
 * Accent for the active paginator page, sampled #3478D2 from the blue "1"
 * circle in the reference footer (region x1440-1486, y790-832). That exact
 * value gives white text only 4.41:1 (< 4.5:1 AA), so the applied token steps
 * to the nearest same-family AA shade #3275CC (4.61:1). #3478D2 itself still
 * passes the 3:1 non-text/UI-component bar against white.
 */
const PAGINATION_ACTIVE = '#3275CC';
const ON_ACCENT_TEXT = '#FFFFFF';

/** Surfaces sampled from the reference: header band #F4F4F4, zebra rows #F9F9F9. */
const HEADER_ROW_BG = '#F4F4F4';
const STRIPED_ROW_BG = '#F9F9F9';

const IndigoAura = definePreset(Aura, {
  // App-wide typography base (F-004 reference calls for clean sans-serif).
  // Aura uses `fontFamily: inherit`, so the document font must be set here
  // in the single preset rather than per component. No web-font download,
  // so CSP stays untouched.
  css: `
:root {
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
`,
  semantic: {
    // App-wide primary: every PrimeNG component (buttons, focus rings,
    // selects, links) inherits the indigo scale from this single token.
    primary: { ...INDIGO_SCALE },
    // Aura's highlight derives from the primary scale (indigo-50 fill with
    // indigo-700 text = 6.17:1, AA-safe), so it needs no explicit override;
    // only the paginator's active page uses the separate blue accent, which
    // Aura otherwise ties to `highlight` and is overridden per-component below.
  },
  components: {
    datatable: {
      headerCell: { background: HEADER_ROW_BG },
      row: { stripedBackground: STRIPED_ROW_BG },
    },
    paginator: {
      navButton: {
        selectedBackground: PAGINATION_ACTIVE,
        selectedColor: ON_ACCENT_TEXT,
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptorsFromDi()),
    providePrimeNG({
      theme: {
        preset: IndigoAura,
        options: {
          darkModeSelector: false,
          cssLayer: false,
        },
      },
    }),
  ],
};
