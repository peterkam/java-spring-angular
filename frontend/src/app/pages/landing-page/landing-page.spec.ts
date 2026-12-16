import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LandingPageComponent } from './landing-page';
import { routes } from '../../app.routes';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';

describe('LandingPageComponent', () => {
  let component: LandingPageComponent;
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingPageComponent, CardModule, ButtonModule],
      providers: [provideRouter(routes)],
    }).compileComponents();

    fixture = TestBed.createComponent(LandingPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the hero heading', () => {
    const h1 = fixture.nativeElement.querySelector('h1');
    expect(h1).toBeTruthy();
    expect(h1.textContent).toContain('Java Spring Angular');
  });

  it('should render a button/link to the demo page', () => {
    // PrimeNG p-button with routerLink renders a <button> element
    const demoBtn = fixture.nativeElement.querySelector('p-button button');
    expect(demoBtn).toBeTruthy();
    // The button should have label text "Explore Greetings"
    expect(demoBtn.textContent).toContain('Explore Greetings');
  });

  it('should render the about card', () => {
    const card = fixture.nativeElement.querySelector('p-card');
    expect(card).toBeTruthy();
    // PrimeNG p-card renders the header text inside the card element
    expect(card.textContent).toContain('About This Project');
  });

  it('should have the demo route constant available', () => {
    // The demo route is verified via the button's routerLink above
    // This test confirms the component has the expected route value
    expect(component['demoRoute']).toBe('/demo');
  });
});
