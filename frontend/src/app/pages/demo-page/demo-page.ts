import { Component, OnInit, ChangeDetectionStrategy, signal, Signal, computed, DestroyRef, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap, tap, catchError, of } from 'rxjs';
import { TableModule } from 'primeng/table';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Greeting, ProblemDetail } from '../../models/greeting';
import { GreetingApiService } from '../../services/greeting.api';

export interface FilterOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-demo-page',
  imports: [
    TableModule,
    MessageModule,
    ButtonModule,
    SelectModule,
    ProgressSpinnerModule,
    FormsModule,
  ],
  templateUrl: './demo-page.html',
  styleUrl: './demo-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoPageComponent implements OnInit {
  greetings: Greeting[] = [];
  selectedLanguage: string = '';
  loading = false;
  error: ProblemDetail | null = null;

  // Convert languages to a signal so computed(filterOptions) re-evaluates reactively.
  readonly languages = signal<string[]>([]);

  // Filter options derived from unique languages (including "All")
  // This computed now tracks the languages() signal, so it updates when data arrives.
  readonly filterOptions: Signal<FilterOption[]> = computed(() => [
    { label: 'All languages', value: '' },
    ...this.languages().map((lang) => ({ label: lang, value: lang })),
  ]);

  // Race-condition guard: a Subject that triggers loadGreetings; switchMap cancels prior requests.
  private readonly reloadTrigger = new Subject<void>();

  // Public read-only handle for test injection.
  get reloadTrigger$() {
    return this.reloadTrigger.asObservable();
  }

  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  constructor(
    private greetingService: GreetingApiService,
  ) {
    // Set up the reactive pipeline: reloadTrigger → switchMap → API call → update state.
    this.reloadTrigger.pipe(
      takeUntilDestroyed(this.destroyRef),
      switchMap(() => {
        this.loading = true;
        this.error = null;
        return this.greetingService.list(this.selectedLanguage || undefined).pipe(
          tap((data) => {
            this.greetings = data;
            // Merge new languages with existing ones to preserve the full
            // option catalogue even when a filtered request returns fewer rows.
            const current = this.languages();
            const newLangs = Array.from(new Set(data.map((g: Greeting) => g.language))).sort();
            // Only update if we gained new languages (indicates an unfiltered load)
            // or if we haven't loaded any yet.
            if (current.length === 0 || newLangs.length > current.length) {
              this.languages.set(newLangs as string[]);
            }
            this.loading = false;
            // OnPush + zoneless: signal the CD ref so the template re-renders
            // when loading/greetings change inside this async RxJS callback.
            this.cdr.markForCheck();
          }),
          catchError((err: ProblemDetail) => {
            this.error = err;
            this.loading = false;
            this.cdr.markForCheck();
            return of([]);
          }),
        );
      }),
    ).subscribe();
  }

  ngOnInit(): void {
    this.reloadTrigger.next();
  }

  onLanguageChange(): void {
    this.reloadTrigger.next();
  }

  retry(): void {
    this.reloadTrigger.next();
  }
}
