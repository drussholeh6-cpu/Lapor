(() => {
  const panel = document.getElementById('chat-panel');
  const fab = document.getElementById('chat-fab');
  const closeButton = document.getElementById('chat-close');
  const log = document.getElementById('chat-log');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const sendButton = document.getElementById('chat-send');
  const count = document.getElementById('chat-count');
  const chips = document.getElementById('chat-chips');
  const openButtons = document.querySelectorAll('[data-chat-open]');

  if (!panel || !fab || !closeButton || !log || !form || !input || !sendButton || !count || !chips) {
    return;
  }

  let available = false;
  let statusChecked = false;
  let busy = false;

  function addMessage(role, text) {
    const message = document.createElement('p');
    message.className = `chat-message chat-message-${role}`;
    message.textContent = text;
    log.append(message);
    log.scrollTop = log.scrollHeight;
    return message;
  }

  function setAvailable(isAvailable) {
    available = isAvailable;
    input.disabled = !available;
    sendButton.disabled = !available || busy;
    chips.querySelectorAll('button').forEach((button) => {
      button.disabled = !available || busy;
    });
  }

  async function checkStatus() {
    if (statusChecked) return;
    statusChecked = true;

    try {
      const response = await fetch('/api/chat/status', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Status asisten tidak tersedia.');

      setAvailable(result.available === true);
      addMessage(
        'assistant',
        available
          ? 'Halo! Saya bisa membantu menjelaskan cara membuat dan melacak aduan. Jangan kirim data pribadi atau kata sandi.'
          : 'Asisten AI belum dikonfigurasi. Silakan coba lagi nanti.',
      );
      if (available && !panel.hidden) input.focus();
    } catch {
      setAvailable(false);
      addMessage('assistant', 'Asisten AI tidak dapat dihubungi saat ini. Silakan coba lagi nanti.');
    }
  }

  function openPanel() {
    panel.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    checkStatus();
    input.focus();
  }

  function closePanel() {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }

  async function submitQuestion(question) {
    const message = question.trim();
    if (!available || busy || !message || message.length > 600) return;

    addMessage('user', message);
    busy = true;
    input.value = '';
    count.textContent = '0/600';
    setAvailable(available);
    const pendingMessage = addMessage('assistant', 'Sedang menyiapkan jawaban…');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ message }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Asisten gagal menjawab. Coba lagi nanti.');
      pendingMessage.textContent = result.reply;
    } catch (error) {
      pendingMessage.textContent = error.message || 'Asisten gagal menjawab. Coba lagi nanti.';
    } finally {
      busy = false;
      setAvailable(available);
      input.focus();
    }
  }

  setAvailable(false);
  openButtons.forEach((button) => button.addEventListener('click', openPanel));
  closeButton.addEventListener('click', closePanel);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  input.addEventListener('input', () => {
    count.textContent = `${input.value.length}/600`;
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitQuestion(input.value);
  });

  chips.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-q]');
    if (button) submitQuestion(button.dataset.q);
  });
})();
