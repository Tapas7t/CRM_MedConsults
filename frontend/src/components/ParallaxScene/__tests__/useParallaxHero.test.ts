import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useParallaxHero } from '../useParallaxHero';

describe('useParallaxHero Hook', () => {
  let heroElement: HTMLDivElement;
  let heroRef: { current: HTMLDivElement | null };
  let matchMediaMock: ReturnType<typeof vi.fn>;
  let rafCallbacks: ((time: number) => void)[] = [];
  let rafIdCounter = 0;

  beforeEach(() => {
    heroElement = document.createElement('div');
    document.body.appendChild(heroElement);
    heroRef = { current: heroElement };

    rafCallbacks = [];
    rafIdCounter = 0;

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return ++rafIdCounter;
    });

    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      // Mock cancellation
    });

    matchMediaMock = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    window.matchMedia = matchMediaMock as unknown as typeof window.matchMedia;

    // Mock IntersectionObserver
    class MockIntersectionObserver {
      callback: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    window.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (heroElement.parentNode) {
      heroElement.parentNode.removeChild(heroElement);
    }
  });

  it('disables motion completely when prefers-reduced-motion is reduce', () => {
    matchMediaMock.mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { result } = renderHook(() => useParallaxHero(heroRef));

    expect(result.current.photoTransform).toBe(
      'translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)'
    );
    expect(result.current.glowTransform).toBe('translate3d(0px, 0px, 0px)');
    expect(result.current.passTransform).toBe(
      'translate3d(0px, 0px, 20px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)'
    );
    // No RAF loop started
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  it('does not attach pointer listeners on touch devices ((hover: none) or (pointer: coarse))', () => {
    const addEventListenerSpy = vi.spyOn(heroElement, 'addEventListener');

    matchMediaMock.mockImplementation((query: string) => ({
      matches: query.includes('hover: none') || query.includes('pointer: coarse'),
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    renderHook(() => useParallaxHero(heroRef));

    // Pointermove should NOT be attached on touch devices
    expect(addEventListenerSpy).not.toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(addEventListenerSpy).not.toHaveBeenCalledWith('pointerleave', expect.any(Function));
  });

  it('pauses RAF loop when tab becomes hidden and resumes when visible', () => {
    const cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame');
    renderHook(() => useParallaxHero(heroRef));

    expect(window.requestAnimationFrame).toHaveBeenCalled();

    // Trigger tab hidden
    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(cancelRafSpy).toHaveBeenCalled();

    // Trigger tab visible
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    });
    const prevCallCount = vi.mocked(window.requestAnimationFrame).mock.calls.length;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(vi.mocked(window.requestAnimationFrame).mock.calls.length).toBeGreaterThan(prevCallCount);
  });

  it('cleans up event listeners and observer on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(heroElement, 'removeEventListener');
    const removeDocListenerSpy = vi.spyOn(document, 'removeEventListener');
    const cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame');

    const { unmount } = renderHook(() => useParallaxHero(heroRef));

    unmount();

    expect(cancelRafSpy).toHaveBeenCalled();
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));
    expect(removeDocListenerSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});
