import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { vi } from 'vitest';

import { FreezeVideoOffscreenDirective } from './freeze-video-offscreen.directive';

class MockIntersectionObserver {
    static instances: MockIntersectionObserver[] = [];

    target: Element | undefined;

    constructor(private readonly callback: IntersectionObserverCallback) {
        MockIntersectionObserver.instances.push(this);
    }

    observe(target: Element): void {
        this.target = target;
    }

    unobserve(): void {}

    disconnect(): void {
        MockIntersectionObserver.instances = MockIntersectionObserver.instances.filter((instance) => instance !== this);
    }

    simulate(isIntersecting: boolean): void {
        if (!this.target) throw new Error('no observed target');

        const entry = { isIntersecting, target: this.target } as unknown as IntersectionObserverEntry;
        this.callback([entry], this as unknown as IntersectionObserver);
    }
}

@Component({
    template: `
        <video appFreezeVideoOffscreen [resumeOnVisible]="resumeOnVisible()">
            <source src="https://instance.social/animation.mp4" type="video/mp4" />
        </video>
    `,
    imports: [FreezeVideoOffscreenDirective],
})
class TestHostComponent {
    readonly resumeOnVisible = signal(true);
}

@Component({
    template: `
        <video autoplay appFreezeVideoOffscreen>
            <source src="https://instance.social/animation.mp4" type="video/mp4" />
        </video>
    `,
    imports: [FreezeVideoOffscreenDirective],
})
class TestAutoplayHostComponent {}

describe('FreezeVideoOffscreenDirective', () => {
    let fixture: ComponentFixture<TestHostComponent>;
    let host: TestHostComponent;
    let video: HTMLVideoElement;
    let observer: MockIntersectionObserver;

    beforeEach(async () => {
        vi.useFakeTimers();
        vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
        MockIntersectionObserver.instances = [];

        await TestBed.configureTestingModule({ imports: [TestHostComponent, TestAutoplayHostComponent] }).compileComponents();

        fixture = TestBed.createComponent(TestHostComponent);
        host = fixture.componentInstance;
        fixture.detectChanges();

        video = fixture.nativeElement.querySelector('video');
        video.play = vi.fn().mockReturnValue(Promise.resolve());
        video.pause = vi.fn();
        video.load = vi.fn();
        setPlaybackState(video, false);

        observer = MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1];
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('should create and observe the host video', () => {
        expect(observer).toBeTruthy();
        expect(observer.target).toBe(video);
    });

    it('should pause the video when it leaves the viewport', () => {
        setPlaybackState(video, true);

        observer.simulate(false);

        expect(video.pause).toHaveBeenCalled();
    });

    it('should not call pause on a video that is not playing', () => {
        observer.simulate(false);

        expect(video.pause).not.toHaveBeenCalled();
    });

    it('should unload the video source after a prolonged absence from the viewport', () => {
        observer.simulate(false);

        vi.advanceTimersByTime(4999);
        expect(video.querySelector('source')).toBeTruthy();

        vi.advanceTimersByTime(1);
        expect(video.querySelector('source')).toBeNull();
        expect(video.load).toHaveBeenCalled();
    });

    it('should restore the source and resume playback when a playing video re-enters the viewport', () => {
        setPlaybackState(video, true);
        observer.simulate(false);
        setPlaybackState(video, false);
        vi.advanceTimersByTime(5000);

        observer.simulate(true);

        const source = video.querySelector('source');
        expect(source?.getAttribute('src')).toBe('https://instance.social/animation.mp4');
        expect(source?.getAttribute('type')).toBe('video/mp4');
        expect(video.load).toHaveBeenCalled();
        expect(video.play).toHaveBeenCalled();
    });

    it('should not resume a paused video when it re-enters the viewport', () => {
        observer.simulate(false);
        vi.advanceTimersByTime(5000);

        observer.simulate(true);

        expect(video.play).not.toHaveBeenCalled();
    });

    it('should not resume when resumeOnVisible is disabled', () => {
        host.resumeOnVisible.set(false);
        setPlaybackState(video, true);

        observer.simulate(false);
        vi.advanceTimersByTime(5000);

        observer.simulate(true);

        expect(video.play).not.toHaveBeenCalled();
    });

    it('should resume an autoplay video frozen before its playback started', () => {
        const autoplay = createAutoplayFixture();

        autoplay.observer.simulate(false);
        vi.advanceTimersByTime(5000);

        expect(autoplay.video.pause).not.toHaveBeenCalled();

        autoplay.observer.simulate(true);

        expect(autoplay.video.play).toHaveBeenCalled();
    });

    it('should not resume an autoplay video paused by the user', () => {
        const autoplay = createAutoplayFixture();

        autoplay.observer.simulate(false);
        autoplay.observer.simulate(true);
        vi.mocked(autoplay.video.play).mockClear();

        autoplay.video.dispatchEvent(new Event('pause'));

        autoplay.observer.simulate(false);
        autoplay.observer.simulate(true);

        expect(autoplay.video.play).not.toHaveBeenCalled();
    });

    it('should not treat a freeze-initiated pause as a user pause', () => {
        setPlaybackState(video, true);

        observer.simulate(false);
        video.dispatchEvent(new Event('pause'));
        setPlaybackState(video, false);

        observer.simulate(true);

        expect(video.play).toHaveBeenCalled();
    });

    it('should start playback for an in-view autoplay video without a prior freeze', () => {
        const autoplay = createAutoplayFixture();

        autoplay.observer.simulate(true);

        expect(autoplay.video.play).toHaveBeenCalled();
    });

    it('should not start playback for an in-view video without the autoplay flag', () => {
        observer.simulate(true);

        expect(video.play).not.toHaveBeenCalled();
    });

    it('should pause playing videos when the document becomes hidden', () => {
        setPlaybackState(video, true);

        setDocumentHidden(true);
        document.dispatchEvent(new Event('visibilitychange'));

        expect(video.pause).toHaveBeenCalled();
    });

    it('should resume videos when the document becomes visible again', () => {
        setPlaybackState(video, true);

        setDocumentHidden(true);
        document.dispatchEvent(new Event('visibilitychange'));
        setPlaybackState(video, false);

        setDocumentHidden(false);
        document.dispatchEvent(new Event('visibilitychange'));

        expect(video.play).toHaveBeenCalled();
    });

    it('should not interact with videos outside the viewport when the document becomes visible', () => {
        observer.simulate(false);

        setDocumentHidden(false);
        document.dispatchEvent(new Event('visibilitychange'));

        expect(video.play).not.toHaveBeenCalled();
    });

    it('should be inert when IntersectionObserver is unavailable', () => {
        vi.unstubAllGlobals();

        const bareFixture = TestBed.createComponent(TestHostComponent);
        expect(() => bareFixture.detectChanges()).not.toThrow();
    });
});

function setPlaybackState(video: HTMLVideoElement, playing: boolean): void {
    Object.defineProperty(video, 'paused', { value: !playing, configurable: true });
    Object.defineProperty(video, 'ended', { value: false, configurable: true });
}

function setDocumentHidden(hidden: boolean): void {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
}

function createAutoplayFixture(): { video: HTMLVideoElement; observer: MockIntersectionObserver } {
    const autoplayFixture = TestBed.createComponent(TestAutoplayHostComponent);
    autoplayFixture.detectChanges();

    const autoplayVideo = autoplayFixture.nativeElement.querySelector('video');
    autoplayVideo.play = vi.fn().mockReturnValue(Promise.resolve());
    autoplayVideo.pause = vi.fn();
    autoplayVideo.load = vi.fn();
    setPlaybackState(autoplayVideo, false);

    const autoplayObserver = MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1];
    return { video: autoplayVideo, observer: autoplayObserver };
}
