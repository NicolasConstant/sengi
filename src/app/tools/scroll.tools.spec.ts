import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { scrollToTopAnimated } from './scroll.tools';

describe('scrollToTopAnimated', () => {
    type ScheduledFrame = { handle: number, callback: (now: number) => void };

    let scheduledFrames: ScheduledFrame[];
    let cancelledHandles: Set<number>;
    let nextHandle: number;
    let currentTime: number;

    beforeEach(() => {
        scheduledFrames = [];
        cancelledHandles = new Set();
        nextHandle = 1;
        currentTime = 0;

        vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
            const handle = nextHandle++;
            scheduledFrames.push({ handle, callback: callback as (now: number) => void });
            return handle;
        });
        vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((handle: number) => {
            cancelledHandles.add(handle);
        });
        vi.spyOn(performance, 'now').mockImplementation(() => currentTime);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    function runFrames(totalDuration: number, frameStep = 16) {
        while (scheduledFrames.length > 0 && currentTime <= totalDuration) {
            currentTime += frameStep;
            const frames = scheduledFrames.splice(0);
            for (const frame of frames) {
                if (!cancelledHandles.has(frame.handle)) {
                    frame.callback(currentTime);
                }
            }
        }
    }

    it('animates the element to the top', () => {
        const element = document.createElement('div');
        element.scrollTop = 1000;

        scrollToTopAnimated(element, 400);
        runFrames(400);

        expect(element.scrollTop).toBe(0);
    });

    it('does not schedule an animation when already at the top', () => {
        const element = document.createElement('div');
        element.scrollTop = 0;

        scrollToTopAnimated(element);

        expect(scheduledFrames.length).toBe(0);
    });

    it('cancels the previous animation when called again', () => {
        const element = document.createElement('div');
        element.scrollTop = 1000;

        scrollToTopAnimated(element, 400);
        expect(scheduledFrames.length).toBe(1);

        scrollToTopAnimated(element, 400);
        expect(cancelledHandles.has(1)).toBe(true);
        expect(scheduledFrames.length).toBe(2);

        runFrames(400);
        expect(element.scrollTop).toBe(0);
    });
});
