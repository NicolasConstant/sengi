import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LabelsTutorialComponent } from './labels-tutorial.component';

describe.skip('LabelsTutorialComponent', () => {
    let component: LabelsTutorialComponent;
    let fixture: ComponentFixture<LabelsTutorialComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [LabelsTutorialComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(LabelsTutorialComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
