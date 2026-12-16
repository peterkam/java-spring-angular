import { TestBed } from '@angular/core/testing';
import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { GreetingApiService } from './greeting.api';
import { Greeting, ProblemDetail } from '../models/greeting';

describe('GreetingApiService', () => {
  let service: GreetingApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        GreetingApiService,
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(GreetingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('list()', () => {
    const sampleGreetings: Greeting[] = [
      { id: 1, message: 'Hello', language: 'en', createdAt: '2024-01-01T00:00:00Z' },
      { id: 2, message: 'Hola', language: 'es', createdAt: '2024-01-02T00:00:00Z' },
    ];

    function flushMicrotasks(): Promise<void> {
      return new Promise((resolve) => {
        queueMicrotask(resolve);
      });
    }

    it('should return greetings with no filter', async () => {
      let received: Greeting[] = [];
      service.list().subscribe({ next: (data) => { received = data; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings');
      expect(req.request.method).toBe('GET');
      req.flush(sampleGreetings);
      expect(received).toEqual(sampleGreetings);
    });

    it('should return greetings filtered by language', async () => {
      let received: Greeting[] = [];
      service.list('en').subscribe({ next: (data) => { received = data; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings?language=en');
      expect(req.request.method).toBe('GET');
      req.flush([sampleGreetings[0]]);
      expect(received).toEqual([sampleGreetings[0]]);
    });

    it('should emit error on server failure', async () => {
      const problem: ProblemDetail = {
        type: 'about:blank',
        title: 'Internal Server Error',
        status: 500,
        detail: 'Something went wrong',
        instance: '/api/v1/greetings',
      };

      let error: ProblemDetail | null = null;
      service.list().subscribe({ error: (err) => { error = err; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings');
      req.flush(problem, { status: 500, statusText: 'Internal Server Error' });
      expect(error).toEqual(problem);
    });

    it('should emit error on network error (no JSON body)', async () => {
      let error: ProblemDetail | null = null;
      service.list().subscribe({ error: (err) => { error = err; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings');
      req.error(new ProgressEvent('error'));
      expect(error).toBeTruthy();
      expect(error!.title).toBe('Error');
      expect(error!.status).toBe(0);
    });
  });

  describe('getById()', () => {
    const sampleGreeting: Greeting = {
      id: 42,
      message: 'Test greeting',
      language: 'en',
      createdAt: '2024-06-01T12:00:00Z',
    };

    function flushMicrotasks(): Promise<void> {
      return new Promise((resolve) => {
        queueMicrotask(resolve);
      });
    }

    it('should return a single greeting by ID', async () => {
      let received: Greeting | null = null;
      service.getById(42).subscribe({ next: (data) => { received = data; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings/42');
      expect(req.request.method).toBe('GET');
      req.flush(sampleGreeting);
      expect(received).toEqual(sampleGreeting);
    });

    it('should emit error on 404', async () => {
      const problem: ProblemDetail = {
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        detail: 'Greeting not found',
        instance: '/api/v1/greetings/999',
      };

      let error: ProblemDetail | null = null;
      service.getById(999).subscribe({ error: (err) => { error = err; } });
      await flushMicrotasks();

      const req = httpMock.expectOne('/api/v1/greetings/999');
      req.flush(problem, { status: 404, statusText: 'Not Found' });
      expect(error).toEqual(problem);
    });
  });
});
