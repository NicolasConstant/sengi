import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

const VIEWPORT_MARGIN = '100px';
const UNLOAD_DELAY_MS = 5000;

@Directive({
    selector: '[appFreezeVideoOffscreen]',
})
export class FreezeVideoOffscreenDirective implements AfterViewInit, OnDestroy {
    readonly resumeOnVisible = input<boolean>(true);

    private readonly video: HTMLVideoElement = inject(ElementRef).nativeElement;

    private observer: IntersectionObserver | undefined;
    private isVisible = true;
    private isFrozen = false;
    private isUnloaded = false;
    private wasPlayingWhenFrozen = false;
    private userPaused = false;
    private unloadTimer: ReturnType<typeof setTimeout> | undefined;
    private unloadedDirectSrc: string | null = null;
    private unloadedSources: Array<{ src: string; type: string }> = [];

    ngAfterViewInit(): void {
        // No-op in DOM environments without IntersectionObserver (e.g. the unit test runtime).
        if (typeof IntersectionObserver === 'undefined') return;

        this.observer = new IntersectionObserver((entries) => this.onIntersection(entries), { rootMargin: VIEWPORT_MARGIN, threshold: 0 });
        this.observer.observe(this.video);
        this.video.addEventListener('pause', this.onVideoPause);
        this.video.addEventListener('play', this.onVideoPlay);
        document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    ngOnDestroy(): void {
        this.clearUnloadTimer();
        this.observer?.disconnect();
        this.video.removeEventListener('pause', this.onVideoPause);
        this.video.removeEventListener('play', this.onVideoPlay);
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }

    private onIntersection(entries: IntersectionObserverEntry[]): void {
        for (const entry of entries) {
            this.isVisible = entry.isIntersecting;
            if (entry.isIntersecting) {
                this.unfreeze();
                this.enforcePlayState();
            } else {
                this.freeze();
            }
        }
    }

    private readonly onVisibilityChange = (): void => {
        if (document.hidden) {
            this.freeze();
        } else if (this.isVisible) {
            this.unfreeze();
            this.enforcePlayState();
        }
    };

    private readonly onVideoPause = (): void => {
        // The pause event the spec queues for our own freeze-initiated pause() call arrives
        // while isFrozen is still set; only pauses outside a freeze count as user pauses.
        if (!this.isFrozen) this.userPaused = true;
    };

    private readonly onVideoPlay = (): void => {
        this.userPaused = false;
    };

    private freeze(): void {
        if (this.isFrozen) return;

        this.isFrozen = true;
        this.wasPlayingWhenFrozen = !this.video.paused && !this.video.ended;
        if (this.wasPlayingWhenFrozen) {
            this.video.pause();
        }
        this.scheduleUnload();
    }

    private unfreeze(): void {
        if (!this.isFrozen) return;

        this.isFrozen = false;
        this.clearUnloadTimer();
        this.restore();
    }

    private enforcePlayState(): void {
        if (document.hidden || !this.isVisible) return;
        if (!this.resumeOnVisible() || this.userPaused) return;
        if (!this.wasPlayingWhenFrozen && !this.video.autoplay) return;
        if (this.video.paused && !this.video.ended) {
            this.video.play().catch(() => {});
        }
    }

    private scheduleUnload(): void {
        if (this.unloadTimer) return;

        this.unloadTimer = setTimeout(() => {
            this.unloadTimer = undefined;
            this.unload();
        }, UNLOAD_DELAY_MS);
    }

    private clearUnloadTimer(): void {
        if (this.unloadTimer) {
            clearTimeout(this.unloadTimer);
            this.unloadTimer = undefined;
        }
    }

    private unload(): void {
        if (this.isUnloaded) return;

        const sources = Array.from(this.video.querySelectorAll('source'));
        this.unloadedSources = sources.map((source) => ({
            src: source.getAttribute('src') ?? '',
            type: source.getAttribute('type') ?? '',
        }));
        sources.forEach((source) => source.remove());

        this.unloadedDirectSrc = this.video.getAttribute('src');
        if (this.unloadedDirectSrc !== null) {
            this.video.removeAttribute('src');
        }

        this.video.load();
        this.isUnloaded = true;
    }

    private restore(): void {
        if (!this.isUnloaded) return;

        if (this.unloadedDirectSrc !== null) {
            this.video.setAttribute('src', this.unloadedDirectSrc);
        }
        for (const saved of this.unloadedSources) {
            const source = this.video.ownerDocument.createElement('source');
            source.setAttribute('src', saved.src);
            if (saved.type) {
                source.setAttribute('type', saved.type);
            }
            this.video.appendChild(source);
        }

        this.unloadedDirectSrc = null;
        this.unloadedSources = [];
        this.video.load();
        this.isUnloaded = false;
    }
}
