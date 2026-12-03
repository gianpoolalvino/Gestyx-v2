import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WebInventory } from './web-inventory';

describe('WebInventory', () => {
  let component: WebInventory;
  let fixture: ComponentFixture<WebInventory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WebInventory]
    }).compileComponents();

    fixture = TestBed.createComponent(WebInventory);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
