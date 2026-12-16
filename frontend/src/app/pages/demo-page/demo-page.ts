import { Component, OnInit, ChangeDetectionStrategy, computed, Signal, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Greeting, ProblemDetail } from '../../models/greeting';
import { GreetingApiService } from '../../services/greeting.api';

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
  languages: string[] = [];
  selectedLanguage: string = '';
  loading = false;
  error: ProblemDetail | null = null;

  // Filter options derived from unique languages (including "All")
  readonly filterOptions: Signal<Array<{ label: string; value: string }>> = computed(() => [
    { label: 'All languages', value: '' },
    ...this.languages.map((lang) => ({ label: lang, value: lang })),
  ]);

  constructor(
    private greetingService: GreetingApiService,
    private cd: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadGreetings();
  }

  loadGreetings(): void {
    this.loading = true;
    this.error = null;
    this.greetingService.list(this.selectedLanguage || undefined).subscribe({
      next: (data) => {
        this.greetings = data;
        // Derive unique languages from the data
        this.languages = Array.from(new Set(data.map((g) => g.language))).sort();
        this.loading = false;
        this.cd.markForCheck();
      },
      error: (err: ProblemDetail) => {
        this.error = err;
        this.loading = false;
        this.cd.markForCheck();
      },
    });
  }

  onLanguageChange(): void {
    this.loadGreetings();
  }

  retry(): void {
    this.loadGreetings();
  }
}
