import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DemoPageComponent } from './demo-page';
import { GreetingApiService } from '../../services/greeting.api';
import { Greeting, ProblemDetail } from '../../models/greeting';
import { of, throwError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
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

      // Reset for retry
      listSpy.mockImplementation((language?: string) => {
        if (language) {
          return of(sampleGreetings.filter((g) => g.language === language));
        }
        return of(sampleGreetings);
      });
      component.retry();
      await detectAndTick();

      expect(component.error).toBeNull();
      expect(component.greetings.length).toBe(3);
    });
  });

  describe('success state', () => {
    it('should render table with greeting data', async () => {
      await detectAndTick();

      // Verify component data
      expect(component.greetings.length).toBe(3);
      expect(component.languages).toEqual(['en', 'es', 'fr']);

      // Filter options include "All languages" plus unique languages
      const opts = component.filterOptions();
      expect(opts[0].label).toBe('All languages');
      expect(opts[0].value).toBe('');

      // PrimeNG p-table with #body template renders rows in tbody
      const rows = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(rows.length).toBe(3);
      expect(rows[0].textContent).toContain('Hello');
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
});
