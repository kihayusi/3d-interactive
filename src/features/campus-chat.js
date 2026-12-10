export function setupCampusChat({ form, input, messages, status, showSpeechBubble, verifySession }) {
  const button = form.querySelector('button');
  const rows = new Map();
  let student;
  let pending;
  let sendRequest;
  let connection = 'Connecting to campus chat…';
  let error = '';

  function showStatus() {
    const text = error || connection;
    if (status.textContent !== text) status.textContent = text;
  }

  function appendMessage(name, text) {
    const atBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 16;
    const row = document.createElement('p');
    const sender = document.createElement('strong');
    sender.textContent = name;
    row.append(sender, document.createTextNode(` ${text}`));
    messages.append(row);
    if (atBottom) messages.scrollTop = messages.scrollHeight;
    return row;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!student || !text || sendRequest) return;

    if (student.guest) {
      appendMessage('You', text);
      if (messages.children.length > 40) messages.firstElementChild.remove();
      input.value = '';
      showSpeechBubble(text);
      return;
    }

    if (pending?.text !== text) pending = { id: crypto.randomUUID(), text };
    const request = new AbortController();
    sendRequest = request;
    button.disabled = true;
    error = '';
    showStatus();
    try {
      const response = await fetch('/api/student/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
      });
      if (request.signal.aborted) return;
      if (response.status === 401) await verifySession();
      if (request.signal.aborted) return;
      if (!response.ok) {
        error = response.status === 429 ? 'Wait a moment before sending again.' : 'Could not send. Try again.';
        return;
      }
      pending = undefined;
      if (input.value.trim() === text) input.value = '';
      showSpeechBubble(text);
    } catch {
      if (!request.signal.aborted) error = 'Could not send. Try again.';
    } finally {
      if (sendRequest === request) {
        sendRequest = undefined;
        button.disabled = false;
        showStatus();
      }
    }
  });

  return {
    setStudent(profile) {
      student = profile;
      sendRequest?.abort();
      sendRequest = undefined;
      pending = undefined;
      button.disabled = false;
      input.value = '';
      rows.clear();
      messages.replaceChildren();
      error = '';
      connection = student?.guest ? 'Guest messages stay on this device.' : 'Connecting to campus chat…';
      showStatus();
    },
    update(snapshot) {
      if (!student || student.guest) return;
      connection = snapshot
        ? `Campus chat · ${snapshot.online} online`
        : 'Reconnecting to campus chat…';
      showStatus();
      if (!snapshot) return;

      const ids = new Set(snapshot.messages.map(message => message.id));
      for (const [id, row] of rows) {
        if (!ids.has(id)) {
          row.remove();
          rows.delete(id);
        }
      }
      for (const message of snapshot.messages) {
        if (!rows.has(message.id)) {
          rows.set(message.id, appendMessage(message.mine ? 'You' : message.name, message.text));
        }
      }
    },
  };
}
