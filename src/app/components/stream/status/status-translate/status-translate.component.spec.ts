import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusTranslateComponent } from './status-translate.component';

describe.skip('StatusTranslateComponent', () => {
    let component: StatusTranslateComponent;
    let fixture: ComponentFixture<StatusTranslateComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [StatusTranslateComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(StatusTranslateComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
