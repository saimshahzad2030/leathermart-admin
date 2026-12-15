export interface FooterLinkSaveParams {
  id: string;
  label: string;
  url: string;
  savingLinkId: string | null;
  setSavingLinkId: (updater: string | null | ((prev: string | null) => string | null)) => void;
  saveFn: (id: string, payload: { label: string; url: string }) => Promise<unknown>;
  onSuccess: () => void | Promise<void>;
  onError: (err: unknown) => void;
}

/**
 * Executes an inline footer link save with synchronous per-link loading state,
 * duplicate-submit prevention, and guaranteed cleanup in `finally`.
 */
export async function executeFooterLinkSave({
  id,
  label,
  url,
  savingLinkId,
  setSavingLinkId,
  saveFn,
  onSuccess,
  onError,
}: FooterLinkSaveParams): Promise<boolean> {
  if (savingLinkId === id) {
    return false;
  }

  setSavingLinkId(id);
  try {
    await saveFn(id, { label: label.trim(), url: url.trim() });
    await onSuccess();
    return true;
  } catch (err) {
    onError(err);
    return false;
  } finally {
    setSavingLinkId((prev) => (prev === id ? null : prev));
  }
}
