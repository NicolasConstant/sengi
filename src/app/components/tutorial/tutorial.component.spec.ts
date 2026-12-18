import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TutorialComponent } from './tutorial.component';

describe.skip('TutorialComponent', () => {
    let component: TutorialComponent;
    let fixture: ComponentFixture<TutorialComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [TutorialComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(TutorialComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
