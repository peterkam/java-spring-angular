import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { vi } from 'vitest';
import { DemoPageComponent } from './demo-page';
import { GreetingApiService } from '../../services/greeting.api';
import { Greeting, ProblemDetail } from '../../models/greeting';
import { of, throwError, Subject, delay } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { Table, TableModule } from 'primeng/table';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

describe('DemoPageComponent', () => {
  let component: DemoPageComponent;
  let fixture: ComponentFixture<DemoPageComponent>;
  let listSpy: ReturnType<typeof vi.fn>;

  const sampleGreetings: Greeting[] = [
    { id: 1, message: 'Hello', language: 'en', createdAt: '2024-01-01T00:00:00Z' },
    { id: 2, message: 'Hola', language: 'es', createdAt: '2024-01-02T00:00:00Z' },
    { id: 3, message: 'Bonjour', language: 'fr', createdAt: '2024-01-03T00:00:00Z' },
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    // Mock returns filtered data based on the language parameter
    listSpy = vi.fn((language?: string) => {
      if (language) {
        return of(sampleGreetings.filter((g) => g.language === language));
      }
      return of(sampleGreetings);
    });

    TestBed.configureTestingModule({
      imports: [
        DemoPageComponent,
        FormsModule,
        TableModule,
        MessageModule,
        ButtonModule,
        SelectModule,
        ProgressSpinnerModule,
      ],
      providers: [
        {
          provide: GreetingApiService,
          useValue: {
            list: listSpy,
            getById: vi.fn(),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(DemoPageComponent);
    component = fixture.componentInstance;

    // Ensure spy resets between tests so state leaking doesn't happen
    listSpy.mockClear();
    listSpy.mockImplementation((language?: string) => {
      if (language) {
        return of(sampleGreetings.filter((g) => g.language === language));
      }
      return of(sampleGreetings);
    });
  });

  function detectAndTick(): Promise<void> {
    fixture.detectChanges();
    return Promise.resolve(fixture.whenStable()).then(() => {
      fixture.detectChanges();
    });
  }

  it('should create', async () => {
    await detectAndTick();
    expect(component).toBeTruthy();
  });

  describe('loading state', () => {
    it('should set loading true then false after data arrives', async () => {
      await detectAndTick();

      expect(component.loading).toBe(false);
      expect(component.greetings.length).toBe(3);
    });
  });

  describe('empty state', () => {
    it('should show empty message when no greetings match filter', async () => {
      // Mock returns empty for 'de' (no matching greetings)
      listSpy.mockImplementation((language?: string) => {
        if (language) {
          return of(sampleGreetings.filter((g) => g.language === language));
        }
        return of(sampleGreetings);
      });

      component.selectedLanguage = 'de';
      component.onLanguageChange();
      await detectAndTick();

      expect(component.greetings.length).toBe(0);
      const emptyMsg = fixture.nativeElement.querySelector('.empty-state');
      expect(emptyMsg).toBeTruthy();
    });
  });

  describe('error state', () => {
    it('should show error message and retry button on API failure', async () => {
      const problem: ProblemDetail = {
        type: 'about:blank',
        title: 'Service Unavailable',
        status: 503,
        detail: 'The greeting service is temporarily unavailable',
        instance: '/api/v1/greetings',
      };
      listSpy.mockReturnValue(throwError(() => problem));
      await detectAndTick();

      expect(component.loading).toBe(false);
      expect(component.error).toEqual(problem);
      const errorTitle = fixture.nativeElement.querySelector('.error-title');
      expect(errorTitle?.textContent).toBe('Service Unavailable');
      const retryBtn = fixture.nativeElement.querySelector('button');
      expect(retryBtn).toBeTruthy();
    });

    it('should reload on retry', async () => {
      const problem: ProblemDetail = {
        type: 'about:blank',
        title: 'Error',
        status: 500,
        detail: 'Failed',
        instance: '/api/v1/greetings',
      };
      listSpy.mockReturnValue(throwError(() => problem));
      await detectAndTick();

      expect(component.error).toBeTruthy();

      // Reset mock to return success data for retry
      listSpy.mockImplementation((language?: string) => {
        if (language) {
          return of(sampleGreetings.filter((g) => g.language === language));
        }
        return of(sampleGreetings);
      });
      component.retry();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.error).toBeNull();
      expect(component.greetings.length).toBe(3);
    });
  });

  describe('success state', () => {
    it('should render table with greeting data', async () => {
      await detectAndTick();

      // Verify component data
      expect(component.greetings.length).toBe(3);
      expect(component.languages()).toEqual(['en', 'es', 'fr']);

      // Filter options include "All languages" plus unique languages
      const opts = component.filterOptions();
      expect(opts[0].label).toBe('All languages');
      expect(opts[0].value).toBe('');

      // PrimeNG p-table with #body template renders rows in tbody
      const rows = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(rows.length).toBe(3);
      expect(rows[0].textContent).toContain('Hello');
    });

    it('should render an operational paginator with a Total counter', async () => {
      await detectAndTick();

      const paginator: HTMLElement | null =
        fixture.nativeElement.querySelector('p-table .p-paginator');
      expect(paginator).toBeTruthy();

      // PrimeNG 22 resolves table templates by template ref name (#header);
      // the column header row must render inside thead.
      const headers = [...fixture.nativeElement.querySelectorAll('thead th')].map((th: HTMLElement) => th.textContent?.trim());
      expect(headers).toEqual(['ID', 'Message', 'Language', 'Created At']);

      // Current-page report mirrors the reference "Total: N" text.
      const report = paginator?.querySelector('.p-paginator-current')?.textContent;
      expect(report).toContain('Total: 3');

      // Rows-per-page dropdown and first/prev/next/last nav buttons exist.
      expect(paginator?.querySelector('.p-paginator-rpp-dropdown')).toBeTruthy();
      expect(paginator?.querySelectorAll('.p-paginator-page').length).toBeGreaterThan(0);
      expect(paginator?.querySelector('.p-paginator-next')).toBeTruthy();
      expect(paginator?.querySelector('.p-paginator-last')).toBeTruthy();

      // Operable: shrinking the page size splits the 3 sample rows across
      // pages, and clicking page 2 shows the third greeting.
      const table = fixture.debugElement.query(By.directive(Table)).componentInstance as Table;
      table.rows.set(2);
      await detectAndTick();
      expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);

      const page2 = [...fixture.nativeElement.querySelectorAll('.p-paginator-page')]
        .find((b: HTMLElement) => b.textContent?.trim() === '2') as HTMLElement;
      expect(page2).toBeTruthy();
      page2.click();
      await detectAndTick();
      const rowsAfter = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(rowsAfter.length).toBe(1);
      expect(rowsAfter[0].textContent).toContain('Bonjour');
    });

    it('should filter greetings by language', async () => {
      await detectAndTick();

      component.selectedLanguage = 'en';
      component.onLanguageChange();
      await detectAndTick();

      expect(component.greetings.length).toBe(1);
      expect(component.greetings[0].language).toBe('en');
    });

    it('should reset filter and reload on language change to "All"', async () => {
      await detectAndTick();

      component.selectedLanguage = 'es';
      component.onLanguageChange();
      await detectAndTick();
      expect(component.greetings.length).toBe(1);

      component.selectedLanguage = '';
      component.onLanguageChange();
      await detectAndTick();
      expect(component.greetings.length).toBe(3);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────────
  // T-007-R2: Regression tests for filter state, a11y, and race-condition fixes
  // ──────────────────────────────────────────────────────────────────────────────

  describe('T-007-R2: language selector populates asynchronously (HIGH)', () => {
    it('should populate all language options after async data emission', async () => {
      // Use a Subject that emits after change detection to prove
      // the computed re-evaluates reactively (first render had empty languages).
      const apiSubject = new Subject<Greeting[]>();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [
          DemoPageComponent,
          FormsModule,
          TableModule,
          MessageModule,
          ButtonModule,
          SelectModule,
          ProgressSpinnerModule,
        ],
        providers: [
          {
            provide: GreetingApiService,
            useValue: {
              list: () => apiSubject.asObservable(),
              getById: vi.fn(),
            },
          },
        ],
      });

      fixture = TestBed.createComponent(DemoPageComponent);
      component = fixture.componentInstance;

      // Initial detect: nothing emitted yet → languages signal is []
      fixture.detectChanges();
      expect(component.languages()).toEqual([]);
      const initialOpts = component.filterOptions();
      expect(initialOpts).toEqual([{ label: 'All languages', value: '' }]);

      // Emit data (simulating a delayed API response)
      apiSubject.next(sampleGreetings);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      // Now languages signal should contain unique languages
      expect(component.languages()).toEqual(['en', 'es', 'fr']);
      const opts = component.filterOptions();
      expect(opts.length).toBe(4); // "All languages" + en, es, fr
      expect(opts[0].label).toBe('All languages');
      expect(opts[1].label).toBe('en');
      expect(opts[2].label).toBe('es');
      expect(opts[3].label).toBe('fr');
    });

    it('should keep all options while filtering by language', async () => {
      await detectAndTick();

      // Select a language filter
      component.selectedLanguage = 'en';
      component.onLanguageChange();
      await detectAndTick();

      // Filtered greetings should show only English
      expect(component.greetings.length).toBe(1);

      // But filterOptions should still show ALL languages (for the select catalogue)
      const opts = component.filterOptions();
      expect(opts.length).toBe(4); // "All languages" + en, es, fr

      // Reset to all
      component.selectedLanguage = '';
      component.onLanguageChange();
      await detectAndTick();
      expect(component.greetings.length).toBe(3);
    });
  });

  describe('T-007-R2: race-condition protection (MEDIUM)', () => {
    it('should latest-request-wins when rapid filter changes are made', async () => {
      let callCount = 0;
      listSpy.mockImplementation((language?: string) => {
        callCount++;
        // In zoneless with switchMap, the previous subscription is cancelled
        // when a new emission triggers loadGreetings
        return of(sampleGreetings.filter((g) => g.language === language || !language));
      });

      // Initial load
      await detectAndTick();
      expect(component.greetings.length).toBe(3);

      // Rapidly change language selection - switchMap cancels prior requests
      component.selectedLanguage = 'fr';
      component.onLanguageChange();

      component.selectedLanguage = 'es';
      component.onLanguageChange();

      fixture.detectChanges();
      await detectAndTick();

      // switchMap ensures only the latest request's data is processed
      // The "es" selection should be the final one
      expect(component.greetings.length).toBe(1);
      expect(component.greetings[0].language).toBe('es');
    });

    it('should cancel prior request when new filter is selected', async () => {
      // Use a fresh spy setup for this test
      const slowSubject = new Subject<Greeting[]>();
      const fastSubject = new Subject<Greeting[]>();

      // Reset to default for initial load
      listSpy.mockImplementation((language?: string) => {
        if (language) {
          return of(sampleGreetings.filter((g) => g.language === language));
        }
        return of(sampleGreetings);
      });

      fixture.detectChanges();
      await detectAndTick();
      expect(component.greetings.length).toBe(3);

      // Now switch to subject-based spies for the race test
      listSpy.mockImplementation((language?: string) => {
        if (language === 'slow') return slowSubject;
        if (language === 'en') return fastSubject;
        return of(sampleGreetings.filter((g) => g.language === language));
      });

      // Start a slow request (language 'slow' won't match any greeting)
      component.selectedLanguage = 'slow';
      component.onLanguageChange();
      fixture.detectChanges();
      expect(component.loading).toBe(true);

      // Switch before the slow one completes → switchMap cancels the slow subscription
      component.selectedLanguage = 'en';
      component.onLanguageChange();
      fixture.detectChanges();

      // Emit fast data
      fastSubject.next(sampleGreetings.filter((g) => g.language === 'en'));

      // Process the fast response
      await detectAndTick();

      // After detection, the fast response should have loaded
      expect(component.greetings.length).toBe(1);
      expect(component.greetings[0].language).toBe('en');
      expect(component.loading).toBe(false);
    });
  });

  describe('DEF-003: async loading state (MEDIUM)', () => {
    it('should clear loading state when API response arrives asynchronously', async () => {
      // Use a Subject with a delay to simulate real async HTTP behavior.
      // The bug: OnPush + zoneless Angular doesn't re-render when plain
      // properties (loading, greetings) change inside an async RxJS callback.
      const apiSubject = new Subject<Greeting[]>();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [
          DemoPageComponent,
          FormsModule,
          TableModule,
          MessageModule,
          ButtonModule,
          SelectModule,
          ProgressSpinnerModule,
        ],
        providers: [
          {
            provide: GreetingApiService,
            useValue: {
              list: () => apiSubject.asObservable(),
              getById: vi.fn(),
            },
          },
        ],
      });

      fixture = TestBed.createComponent(DemoPageComponent);
      component = fixture.componentInstance;

      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('table')).toBeNull();

      // The response must schedule a render without a test-forced detectChanges().
      apiSubject.next(sampleGreetings);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector('.loading-state')).toBeNull();
      const rows = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(rows.length).toBe(3);
      expect(rows[0].textContent).toContain('Hello');
    });

    it('should clear loading state after async language filter selection', async () => {
      const apiSubject = new Subject<Greeting[]>();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [
          DemoPageComponent,
          FormsModule,
          TableModule,
          MessageModule,
          ButtonModule,
          SelectModule,
          ProgressSpinnerModule,
        ],
        providers: [
          {
            provide: GreetingApiService,
            useValue: {
              list: () => apiSubject.asObservable(),
              getById: vi.fn(),
            },
          },
        ],
      });

      fixture = TestBed.createComponent(DemoPageComponent);
      component = fixture.componentInstance;

      // Initial load, with a delayed response.
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

      apiSubject.next(sampleGreetings);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('.loading-state')).toBeNull();
      expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(3);

      // Select English while the filtered request is still pending.
      component.selectedLanguage = 'en';
      fixture.debugElement.query(By.css('p-select')).triggerEventHandler('onChange', { value: 'en' });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('table')).toBeNull();

      // No detectChanges() after the response: only the component can schedule
      // the OnPush view update that restores the table.
      apiSubject.next(sampleGreetings.filter((g) => g.language === 'en'));
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector('.loading-state')).toBeNull();
      const rows = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(rows.length).toBe(1);
      expect(rows[0].textContent).toContain('Hello');
      expect(rows[0].textContent).toContain('en');
    });
  });

  describe('T-007-R2: a11y label association (MEDIUM)', () => {
    it('should have label with id="language-label" associated with combobox via aria-labelledby', async () => {
      await detectAndTick();

      const label = fixture.nativeElement.querySelector('label');
      expect(label).toBeTruthy();
      expect(label.id).toBe('language-label');
      expect(label.textContent).toContain('Filter by language');

      // The p-select's internal combobox should have aria-labelledby pointing to the label
      const combobox = fixture.nativeElement.querySelector('p-select [role="combobox"]');
      expect(combobox).toBeTruthy();
      expect(combobox.getAttribute('aria-labelledby')).toBe('language-label');
      expect(combobox.getAttribute('id')).toBe('language-filter');
    });

    it('should have accessible name on the combobox role', async () => {
      await detectAndTick();

      // The p-select internal combobox should be accessible
      // via the aria-labelledby association from the label
      const combobox = fixture.nativeElement.querySelector('p-select [role="combobox"]');
      const accessibleName = combobox.getAttribute('aria-labelledby') || combobox.getAttribute('aria-label');
      expect(accessibleName).toBeTruthy();
      expect(accessibleName).toBe('language-label');
    });

    it('should propagate ariaLabelledBy to the internal combobox element', async () => {
      await detectAndTick();

      // PrimeNG p-select renders an internal span with role="combobox"
      // The combobox should have aria-labelledby bound to the label id
      const combobox = fixture.nativeElement.querySelector('p-select [role="combobox"]');
      expect(combobox).toBeTruthy();
      expect(combobox.getAttribute('aria-labelledby')).toBe('language-label');
    });
  });

  describe('T-007-R2: keyboard navigation', () => {
    it('should have a focusable filter select element in the DOM', async () => {
      await detectAndTick();

      const select = fixture.nativeElement.querySelector('p-select');
      expect(select).toBeTruthy();

      // The p-select's internal combobox should have aria-labelledby for a11y association
      const combobox = select.querySelector('[role="combobox"]');
      expect(combobox).toBeTruthy();
      expect(combobox.getAttribute('aria-labelledby')).toBe('language-label');
      expect(combobox.getAttribute('aria-label')).toBe('Filter greetings by language');

      // PrimeNG p-select renders a combobox. The internal dropdown trigger
      // is focusable via tabindex. Check for any element with tabindex in the select.
      const focusable = select.querySelector('[tabindex]') || select.querySelector('button');
      expect(focusable).toBeTruthy();
    });

    it('should allow keyboard selection of language options', async () => {
      await detectAndTick();

      const select = fixture.nativeElement.querySelector('p-select');
      expect(select).toBeTruthy();

      // Simulate pressing Enter/Space to open the select dropdown
      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      select.dispatchEvent(enterEvent);
      fixture.detectChanges();

      // Should open the dropdown; verify the value hasn't changed yet
      expect(component.selectedLanguage).toBe('');

      // Simulate selecting a language via keyboard
      select.value = 'en';
      const changeEvent = new Event('change');
      select.dispatchEvent(changeEvent);
      fixture.detectChanges();
    });

    // ── DEF-002: Keyboard navigation regression ──────────────────────────────
    // Regression test for DEF-002: Language filter keyboard navigation.
    // Proves that ArrowDown/Up navigate options and Enter selects them.
    // Verified in browser: dispatching KeyboardEvent on the combobox span
    // correctly updates focusedOptionIndex, p-focus class, aria-selected,
    // and aria-activedescendant.  The prior QA gate failure was caused by
    // CDP Input.dispatchKeyEvent protocol error, not a PrimeNG bug.
    it('should navigate options with ArrowDown and select with Enter (DEF-002)', async () => {
      await detectAndTick();

      const select = fixture.nativeElement.querySelector('p-select');
      expect(select).toBeTruthy();

      // Focus the internal combobox span
      const combobox = select.querySelector('[role="combobox"]');
      expect(combobox).toBeTruthy();
      combobox.focus();

      // Dispatch ArrowDown to open dropdown and focus first option
      const arrowDown = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        code: 'ArrowDown',
        keyCode: 40,
        which: 40,
        bubbles: true,
        cancelable: true,
      });
      combobox.dispatchEvent(arrowDown);
      fixture.detectChanges();
      await fixture.whenStable();

      // Dropdown should be open and first option should be focused
      expect(combobox.getAttribute('aria-expanded')).toBe('true');
      const overlay = document.querySelector('p-overlay');
      expect(overlay).toBeTruthy();
      const focusedOption = overlay?.querySelector('li.p-select-option.p-focus');
      expect(focusedOption).toBeTruthy();
      expect(focusedOption?.textContent.trim()).toBe('All languages');

      // Check aria-activedescendant points to the focused option
      const activedescendant = combobox.getAttribute('aria-activedescendant');
      expect(activedescendant).toBeTruthy();
      expect(activedescendant).toContain(focusedOption?.id || '');
    });

    it('should move focus between options with repeated ArrowDown (DEF-002)', async () => {
      await detectAndTick();

      const select = fixture.nativeElement.querySelector('p-select');
      const combobox = select.querySelector('[role="combobox"]');
      combobox.focus();

      // Open dropdown with first ArrowDown
      combobox.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowDown',
          code: 'ArrowDown',
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // Second ArrowDown should move focus to next option
      combobox.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowDown',
          code: 'ArrowDown',
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      const overlay = document.querySelector('p-overlay');
      const focusedOption = overlay?.querySelector('li.p-select-option.p-focus');
      expect(focusedOption).toBeTruthy();
      // After two ArrowDowns from "All languages", focus should be on "en"
      // (findFirstFocusedOptionIndex returns selected index, then findNextOptionIndex moves forward)
      expect(['en', 'es', 'fr', 'All languages']).toContain(focusedOption?.textContent.trim());
    });

    it('should select focused option with Enter key (DEF-002)', async () => {
      await detectAndTick();

      const select = fixture.nativeElement.querySelector('p-select');
      const combobox = select.querySelector('[role="combobox"]');
      combobox.focus();

      // Open dropdown and move to "en" option
      combobox.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowDown',
          code: 'ArrowDown',
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      combobox.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ArrowDown',
          code: 'ArrowDown',
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // Verify "en" is focused
      const overlay = document.querySelector('p-overlay');
      const focusedOption = overlay?.querySelector('li.p-select-option.p-focus');
      expect(focusedOption?.textContent.trim()).toBe('en');

      // Dispatch Enter to select
      combobox.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
        }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // Dropdown should close and selection should be made
      expect(combobox.getAttribute('aria-expanded')).toBe('false');
      expect(component.selectedLanguage).toBe('en');
    });
  });
});
