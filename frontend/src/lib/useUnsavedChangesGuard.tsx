import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmModal } from '../components/ui/ConfirmModal';

/**
 * Protects unsaved form changes:
 * - browser tab close / reload via `beforeunload`
 * - in-app navigation through any internal link (sidebar, breadcrumbs, page links) via a ConfirmModal
 * Returns the modal element to render inside the page.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const navigate = useNavigate();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank') return;
      const href = anchor.getAttribute('href') || '';
      if (!href.startsWith('/') || href === window.location.pathname + window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(href);
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [isDirty]);

  const modal = (
    <ConfirmModal
      isOpen={pendingHref !== null}
      onClose={() => setPendingHref(null)}
      onConfirm={() => {
        const target = pendingHref;
        setPendingHref(null);
        if (target) navigate(target);
      }}
      title="Leave without saving?"
      description="You have unsaved changes on this page. They will be lost if you leave now."
      confirmLabel="Leave page"
      cancelLabel="Stay"
      confirmVariant="danger"
    />
  );

  return { guardModal: modal };
}
