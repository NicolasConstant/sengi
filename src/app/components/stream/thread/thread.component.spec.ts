import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ThreadComponent } from './thread.component';

describe.skip('ThreadComponent', () => {
    let component: ThreadComponent;
    let fixture: ComponentFixture<ThreadComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [ThreadComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(ThreadComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
