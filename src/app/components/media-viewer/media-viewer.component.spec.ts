import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HotkeysService } from 'angular2-hotkeys';
import { Store } from '@ngxs/store';

import { OpenMediaEvent } from '../../models/common.model';
import { Attachment } from '../../services/models/mastodon.interfaces';
import { GlobalSettings } from '../../states/settings.state';
import { MediaViewerComponent } from './media-viewer.component';

describe('MediaViewerComponent', () => {
    let component: MediaViewerComponent;
    let fixture: ComponentFixture<MediaViewerComponent>;
    let attachments: Attachment[];

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [MediaViewerComponent],
            providers: [
                { provide: HotkeysService, useValue: { add: () => {}, remove: () => {} } },
                { provide: Store, useValue: { snapshot: () => ({ globalsettings: { settings: new GlobalSettings() } }) } },
            ],
        }).compileComponents();
    });

    beforeEach(() => {
        attachments = [
            {
                id: '0',
                type: 'image',
                url: 'http://fake.url/0.jpg',
                preview_url: '',
                remote_url: '',
                text_url: '',
                meta: null,
                description: '',
                pleroma: null,
            },
            {
                id: '1',
                type: 'image',
                url: 'http://fake.url/1.jpg',
                preview_url: '',
                remote_url: '',
                text_url: '',
                meta: null,
                description: '',
                pleroma: null,
            },
            {
                id: '2',
                type: 'image',
                url: 'http://fake.url/2.jpg',
                preview_url: '',
                remote_url: '',
                text_url: '',
                meta: null,
                description: '',
                pleroma: null,
            },
        ];

        fixture = TestBed.createComponent(MediaViewerComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('openedMediaEvent', new OpenMediaEvent(0, attachments, null));
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should initialize attachments and current index from the opened media event', () => {
        expect(component.attachments().length).toBe(3);
        expect(component.currentIndex()).toBe(0);
        expect(component.previousAvailable()).toBe(false);
        expect(component.nextAvailable()).toBe(true);
    });

    it('should navigate to the next attachment', () => {
        component.next(fakeEvent());
        fixture.detectChanges();

        expect(component.currentIndex()).toBe(1);
        expect(component.previousAvailable()).toBe(true);
        expect(component.nextAvailable()).toBe(true);
    });

    it('should navigate to the previous attachment', () => {
        component.next(fakeEvent());
        fixture.detectChanges();

        component.previous(fakeEvent());
        fixture.detectChanges();

        expect(component.currentIndex()).toBe(0);
        expect(component.previousAvailable()).toBe(false);
    });

    it('should not navigate beyond the last attachment', () => {
        component.next(fakeEvent());
        fixture.detectChanges();
        component.next(fakeEvent());
        fixture.detectChanges();
        component.next(fakeEvent());
        fixture.detectChanges();

        expect(component.currentIndex()).toBe(2);
        expect(component.nextAvailable()).toBe(false);
    });

    it('should navigate with the arrow keys', () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        fixture.detectChanges();

        expect(component.currentIndex()).toBe(1);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
        fixture.detectChanges();

        expect(component.currentIndex()).toBe(0);
    });

    it('should preload all image attachments while only rendering the active video', () => {
        const mixedAttachments = [
            fakeAttachment('10', 'image'),
            fakeAttachment('11', 'gifv'),
            fakeAttachment('12', 'image'),
            fakeAttachment('13', 'gifv'),
        ];
        fixture.componentRef.setInput('openedMediaEvent', new OpenMediaEvent(1, mixedAttachments, null));
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('img').length).toBe(2);
        expect(fixture.nativeElement.querySelectorAll('video').length).toBe(1);

        component.next(fakeEvent());
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('img').length).toBe(2);
        expect(fixture.nativeElement.querySelectorAll('video').length).toBe(0);

        component.next(fakeEvent());
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('img').length).toBe(2);
        expect(fixture.nativeElement.querySelectorAll('video').length).toBe(1);
    });
});

function fakeEvent(): any {
    return { stopPropagation: () => {} };
}

function fakeAttachment(id: string, type: 'image' | 'gifv'): Attachment {
    return {
        id,
        type,
        url: `http://fake.url/${id}`,
        preview_url: '',
        remote_url: '',
        text_url: '',
        meta: null,
        description: '',
        pleroma: null,
    };
}
