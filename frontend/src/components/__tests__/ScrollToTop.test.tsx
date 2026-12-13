import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import { ScrollToTop } from '../ScrollToTop';

describe('ScrollToTop', () => {
  const scrollToMock = vi.fn();

  beforeEach(() => {
    scrollToMock.mockReset();
    window.scrollTo = scrollToMock;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it('scrolls to top and moves focus to h1 on pathname change, but not on query-only change', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/']}>
        <ScrollToTop />
        <nav>
          <Link to="/?tab=2">Query Change</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms#disclaimer">Terms Section</Link>
        </nav>
        <main id="main-content">
          <Routes>
            <Route path="/" element={<h1>Home Heading</h1>} />
            <Route path="/privacy" element={<h1>Privacy Heading</h1>} />
            <Route
              path="/terms"
              element={
                <div>
                  <h1>Terms Heading</h1>
                  <section id="disclaimer">Disclaimer Section</section>
                </div>
              }
            />
          </Routes>
        </main>
      </MemoryRouter>
    );

    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
    expect(document.activeElement?.textContent).toBe('Home Heading');

    // Query-string-only change must NOT trigger scroll
    scrollToMock.mockClear();
    await user.click(screen.getByRole('link', { name: 'Query Change' }));
    expect(scrollToMock).not.toHaveBeenCalled();

    // Pathname change MUST scroll to top and focus new h1
    await user.click(screen.getByRole('link', { name: 'Privacy Policy' }));
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
    expect(document.activeElement?.textContent).toBe('Privacy Heading');

    // Hash navigation scrolls to hash target with auto when reduced motion is active
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;
    await user.click(screen.getByRole('link', { name: 'Terms Section' }));
    expect(screen.getByText('Disclaimer Section')).toBeInTheDocument();
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'auto' });
  });
});
