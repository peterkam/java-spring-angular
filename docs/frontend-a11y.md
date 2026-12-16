# Frontend Accessibility Notes

## Overview

The Angular frontend follows semantic HTML and ARIA conventions. All interactive elements are keyboard-accessible and support screen readers.

## Keyboard Navigation

- **Landing → Demo**: The LandingPage provides a `p-button` with `routerLink="/demo"` that is a native `<button>` element — it is focusable via Tab and activatable via Enter/Space, requiring no mouse.
- **Demo page filter**: The `p-select` language filter renders a focusable button. Open with Enter/Space, navigate options with Arrow keys, confirm with Enter.
- **Retry button**: Error state renders a `p-button` (native `<button>`) — Tab to focus, Enter to retry.

## Focus Management

- **Initial focus**: No explicit `autoFocus` — default tab order is used from the page start.
- **Demo page states**:
  - Loading spinner has `role="status"` and `aria-label="Loading greetings"` — announces to screen readers but does not steal focus.
  - Error state: the `p-message` is informational; the Retry button is the actionable element.
  - Empty state: `role="status"` with `aria-label="No greetings found"`.
- **Table**: The `p-table` has `aria-label="List of greeting messages"` and each `<th>` has `scope="col"` for proper column association.

## Labels

| Element | Label mechanism |
|---------|----------------|
| Language filter | `<label for="language-filter">` + `id="language-filter"` on the p-select wrapper |
| Language filter (assistive) | `aria-label="Filter greetings by language"` on the p-select |
| Loading state | `role="status"`, `aria-label="Loading greetings"` |
| Loading spinner | `aria-label="Loading"` |
| Error message | `severity="error"`, `variant="outlined"` (PrimeNG semantics) |
| Greetings table | `aria-label="List of greeting messages"` |
| Empty state | `role="status"`, `aria-label="No greetings found"` |

## Error and Empty States

- **Error**: `p-message` with `severity="error"` and `variant="outlined"` displays the problem title and detail from the API. A "Retry" button (`p-button`) restarts the API call. Error is mapped via `ProblemDetail` (RFC 9457).
- **Empty**: `p-message` with `severity="info"` and `variant="outlined"` suggests clearing the language filter. The empty-state div has `role="status"` for live regions.

## Bundle Budget Justification

| Metric | Value |
|--------|-------|
| Initial bundle (raw) | 1.24 MB |
| Transfer size (gzip) | 235 kB |
| Warning budget | 900 kB (raised from 500 kB) |
| Error budget | 1.5 MB (raised from 1.0 MB) |

**Rationale**: PrimeNG 22 + PrimeIcons contribute a significant base footprint. The 1.24 MB raw bundle is dominated by the PrimeNG component library (Table, Message, Button, Select, ProgressSpinner, Menubar, Card, Toolbar). Transfer size is a more relevant metric for end users at 235 kB, well under typical budgets. Raising the error budget to 1.5 MB provides margin for additional PrimeNG components without hiding unnecessary bundle growth.

## Known Limitations

- PrimeNG component internal markup is not queried in tests (tests use stable selectors like `tbody tr`, not PrimeNG-generated class names).
- Focus trapping is not implemented for modals or dialogs (none are used in the current scope).
- Color contrast has not been audited against WCAG AA thresholds.
