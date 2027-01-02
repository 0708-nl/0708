(async () => {
  if (document.getElementById('0708-assistant-root')) return;

  async function fetchWithTimeout(url, options, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try { return await fetch(url, { ...options, signal: controller.signal }); }
    finally { clearTimeout(timer); }
  }

  try {
    const response = await fetchWithTimeout('/api/assistant', { headers: { Accept: 'application/json' }, cache: 'no-store' }, 5000);
    const status = response.ok ? await response.json() : null;
    if (status?.enabled !== true) return;
  } catch {
    return; // A missing/unconfigured assistant must not affect the rest of the site.
  }
  if (document.getElementById('0708-assistant-root')) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/assistant.css?v=2';
  const stylesheetReady = new Promise(resolve => {
    stylesheet.addEventListener('load', () => resolve(true), { once: true });
    stylesheet.addEventListener('error', () => resolve(false), { once: true });
  });
  document.head.append(stylesheet);
  if (!(await stylesheetReady)) { stylesheet.remove(); return; }
  if (document.getElementById('0708-assistant-root')) return;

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
      <p class="assistant-footnote">AI answers can make mistakes. Messages go to OpenAI; don’t share sensitive info. <a href="/privacy/">Privacy</a> · <a href="mailto:contact@0708.nl">Contact</a>.</p>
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
    else launcher.focus();
  }

  function responseUnavailable(error) {
    return error?.name === 'AbortError' || error?.name === 'TypeError';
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
    if (!clean || clean.length > 1500 || waiting) return;

    waiting = true;
    input.disabled = true;
    form.querySelector('button').disabled = true;
    suggestions.hidden = true;

    addMessage('user', clean);
    const history = [...conversation.slice(-8), { role: 'user', content: clean }];
    const typing = addMessage('assistant', 'Thinking...', 'assistant-message--typing');

    try {
      const response = await fetchWithTimeout('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ messages: history })
      }, 30000);
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.reply !== 'string' || !data.reply.trim()) throw new Error(data.error || 'Something went wrong. Try again.');
      typing.querySelector('p').textContent = data.reply;
      typing.classList.remove('assistant-message--typing');
      conversation.splice(0, conversation.length, ...history, { role: 'assistant', content: data.reply });
      if (conversation.length > 8) conversation.splice(0, conversation.length - 8);
    } catch (error) {
      typing.querySelector('p').textContent = responseUnavailable(error) ? 'The connection dropped. Please try again.' : (error.message || 'Something went wrong. Try again.');
      typing.classList.remove('assistant-message--typing');
      if (!panel.hidden) input.value = clean;
    } finally {
      waiting = false;
      input.disabled = false;
      form.querySelector('button').disabled = false;
      if (!panel.hidden) input.focus();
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
    }
  });
})();
