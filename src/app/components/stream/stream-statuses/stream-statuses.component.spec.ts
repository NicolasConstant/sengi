import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StreamStatusesComponent } from './stream-statuses.component';

describe.skip('StreamStatusesComponent', () => {
    let component: StreamStatusesComponent;
    let fixture: ComponentFixture<StreamStatusesComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [StreamStatusesComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(StreamStatusesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
