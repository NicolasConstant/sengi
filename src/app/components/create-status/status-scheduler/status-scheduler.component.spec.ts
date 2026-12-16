import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusSchedulerComponent } from './status-scheduler.component';

describe.skip('StatusSchedulerComponent', () => {
    let component: StatusSchedulerComponent;
    let fixture: ComponentFixture<StatusSchedulerComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [StatusSchedulerComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(StatusSchedulerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
