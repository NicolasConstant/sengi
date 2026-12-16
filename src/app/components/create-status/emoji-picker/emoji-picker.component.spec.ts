import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmojiPickerComponent } from './emoji-picker.component';

describe.skip('EmojiPickerComponent', () => {
    let component: EmojiPickerComponent;
    let fixture: ComponentFixture<EmojiPickerComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [EmojiPickerComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(EmojiPickerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
