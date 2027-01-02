let confirmCallback = null;

export function showToast(message, type = 'success') {
  const el = document.getElementById('toast-notification');
  if (!el) return;
  el.textContent = message;
  el.className = `toast ${type} show`;
  setTimeout(() => {
    el.classList.remove('show');
  }, 3000);
}

export function toggleModal(modal, show) {
  if (!modal) return;
  modal.classList.toggle('opacity-0', !show);
  modal.classList.toggle('pointer-events-none', !show);
  document.body.classList.toggle('modal-active', show);
}

export function setLoader(visible) {
  const loader = document.getElementById('loader');
  if (loader) loader.classList.toggle('hidden', !visible);
}

export function initSharedModals() {
  const confirmModal = document.getElementById('confirm-modal');
  const confirmText = document.getElementById('confirm-modal-text');
  const confirmOk = document.getElementById('confirm-ok-btn');
  const confirmCancel = document.getElementById('confirm-cancel-btn');
  const shareModal = document.getElementById('share-modal');
  const copyBtn = document.getElementById('copy-share-link-btn');

  confirmOk?.addEventListener('click', async () => {
    const cb = confirmCallback;
    confirmCallback = null;
    toggleModal(confirmModal, false);
    if (cb) await cb();
  });

  confirmCancel?.addEventListener('click', () => {
    confirmCallback = null;
    toggleModal(confirmModal, false);
  });

  copyBtn?.addEventListener('click', async () => {
    const input = document.getElementById('share-link-input');
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input.value);
    } catch {
      input.select();
      document.execCommand('copy');
    }
    showToast('Link copied to clipboard.', 'success');
    toggleModal(shareModal, false);
  });

  document.querySelectorAll('.modal-close, .modal-overlay').forEach((el) => {
    el.addEventListener('click', () => {
      document.querySelectorAll('.modal').forEach((m) => toggleModal(m, false));
    });
  });

  return {
    showConfirm(message, onConfirm) {
      if (confirmText) confirmText.textContent = message;
      confirmCallback = onConfirm;
      toggleModal(confirmModal, true);
    },
  };
}
