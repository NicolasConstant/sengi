import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MentionsComponent } from './mentions.component';

describe.skip('MentionsComponent', () => {
    let component: MentionsComponent;
    let fixture: ComponentFixture<MentionsComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [MentionsComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(MentionsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
