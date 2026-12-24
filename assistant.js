(() => {
  if (document.getElementById('0708-assistant-root')) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/assistant.css?v=1';
  document.head.append(stylesheet);

  const root = document.createElement('div');
  root.id = '0708-assistant-root';
  root.className = 'assistant-root';
  root.innerHTML = `
    <button class="assistant-launcher" type="button" aria-expanded="false" aria-controls="assistant-panel" aria-label="Open 0708 assistent">
      <span class="assistant-launcher-mark" aria-hidden="true">07</span>
      <span class="assistant-launcher-label">Ask 0708</span>
      <span class="assistant-launcher-dot" aria-hidden="true"></span>
    </button>

    <section class="assistant-panel" id="assistant-panel" aria-label="0708 assistent chat" hidden>
      <header class="assistant-header">
        <div class="assistant-brand">
          <span class="assistant-avatar" aria-hidden="true">07</span>
          <span class="assistant-brand-copy">
            <strong>0708 assistent</strong>
            <span><i aria-hidden="true"></i> HERE FOR 0708 QUESTIONS</span>
          </span>
        </div>
        <button class="assistant-close" type="button" aria-label="Close chat">×</button>
      </header>

      <div class="assistant-intro">
        <p class="assistant-kicker">WELCOME TO 0708.NL</p>
        <h2>Yo. What's the question?</h2>
        <p>Music, releases, links or anything about 0708. Ask away — no need to speak robot.</p>
      </div>

      <div class="assistant-messages" role="log" aria-live="polite" aria-relevant="additions text">
        <div class="assistant-message assistant-message--bot">
          <span class="assistant-message-name">0708 ASSISTENT</span>
          <p>I'm online-ish. Ask me something about 0708 and I'll do my best. 🔊</p>
        </div>
      </div>

      <div class="assistant-suggestions" aria-label="Suggested questions">
        <button type="button" data-prompt="What kind of music does 0708 make?">What music?</button>
        <button type="button" data-prompt="Where can I listen to 0708?">Where to listen?</button>
        <button type="button" data-prompt="What are the latest releases?">Latest releases</button>
      </div>

      <form class="assistant-form">
        <label class="assistant-sr-only" for="assistant-input">Your question</label>
        <input id="assistant-input" name="message" type="text" maxlength="1500" placeholder="Ask about 0708..." autocomplete="off" required>
        <button type="submit" aria-label="Send message"><span aria-hidden="true">↑</span></button>
      </form>
      <p class="assistant-footnote">AI-generated answers can make mistakes. For official enquiries: <a href="mailto:contact@0708.nl">contact@0708.nl</a>.</p>
    </section>
  `;

  document.body.append(root);

  const launcher = root.querySelector('.assistant-launcher');
  const panel = root.querySelector('.assistant-panel');
  const closeButton = root.querySelector('.assistant-close');
  const form = root.querySelector('.assistant-form');
  const input = root.querySelector('#assistant-input');
  const messagesElement = root.querySelector('.assistant-messages');
  const suggestions = root.querySelector('.assistant-suggestions');
  const conversation = [];
  let waiting = false;

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    launcher.setAttribute('aria-label', open ? 'Close 0708 assistent' : 'Open 0708 assistent');
    if (open) input.focus();
  }

  function addMessage(role, text, extraClass = '') {
    const message = document.createElement('div');
    message.className = `assistant-message ${role === 'assistant' ? 'assistant-message--bot' : 'assistant-message--user'} ${extraClass}`.trim();

    if (role === 'assistant') {
      const name = document.createElement('span');
      name.className = 'assistant-message-name';
      name.textContent = '0708 ASSISTENT';
      message.append(name);
    }

    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    message.append(paragraph);
    messagesElement.append(message);
    messagesElement.scrollTop = messagesElement.scrollHeight;
    return message;
  }

  async function sendMessage(text) {
    const clean = text.trim();
    if (!clean || waiting) return;

    waiting = true;
    input.disabled = true;
    form.querySelector('button').disabled = true;
    suggestions.hidden = true;

    addMessage('user', clean);
    conversation.push({ role: 'user', content: clean });
    const typing = addMessage('assistant', 'Thinking...', 'assistant-message--typing');

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ messages: conversation.slice(-10) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
      typing.querySelector('p').textContent = data.reply;
      typing.classList.remove('assistant-message--typing');
      conversation.push({ role: 'assistant', content: data.reply });
    } catch (error) {
      typing.querySelector('p').textContent = error.message || 'The connection dropped. Please try again.';
      typing.classList.remove('assistant-message--typing');
      conversation.pop();
    } finally {
      waiting = false;
      input.disabled = false;
      form.querySelector('button').disabled = false;
      input.focus();
      messagesElement.scrollTop = messagesElement.scrollHeight;
    }
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  closeButton.addEventListener('click', () => setOpen(false));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    sendMessage(text);
  });

  suggestions.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-prompt]');
    if (!button) return;
    sendMessage(button.dataset.prompt || '');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      launcher.focus();
    }
  });
})();
