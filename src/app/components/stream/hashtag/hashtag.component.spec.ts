import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HashtagComponent } from './hashtag.component';

describe.skip('HashtagComponent', () => {
    let component: HashtagComponent;
    let fixture: ComponentFixture<HashtagComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [HashtagComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(HashtagComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
