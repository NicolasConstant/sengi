const runningAnimations = new WeakMap<HTMLElement, number>();

export function scrollToTopAnimated(element: HTMLElement, duration = 250): void {
    const start = element.scrollTop;
    if (start === 0) return;

    const previousAnimation = runningAnimations.get(element);
    if (previousAnimation) cancelAnimationFrame(previousAnimation);

    const startTime = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (now: number) => {
        const progress = Math.min((now - startTime) / duration, 1);
        element.scrollTop = start * (1 - easeOutCubic(progress));
        if (progress < 1) {
            runningAnimations.set(element, requestAnimationFrame(step));
        } else {
            runningAnimations.delete(element);
        }
    };
    runningAnimations.set(element, requestAnimationFrame(step));
}
