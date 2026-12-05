import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';

import { StreamOverlayComponent } from './stream-overlay.component';

describe.skip('StreamOverlayComponent', () => {
  let component: StreamOverlayComponent;
  let fixture: ComponentFixture<StreamOverlayComponent>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [ StreamOverlayComponent ],
      imports: [ CommonModule, FontAwesomeModule ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(StreamOverlayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
