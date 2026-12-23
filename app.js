(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const $ = (id) => document.getElementById(id);
  const STORE_SETTINGS = 'vibeai_settings_v1';
  const STORE_CHATS = 'vibeai_chats_v1';
  const VALID_THEMES = ['dark', 'light', 'purple', 'emerald', 'sunset'];

  const els = {
    sidebar: $('sidebar'), overlay: $('sidebarOverlay'), chatList: $('chatList'),
    menuBtn: $('menuBtn'), newChatBtn: $('newChatBtn'), clearChatsBtn: $('clearChatsBtn'),
    modeSelect: $('modeSelect'), modelSelect: $('modelSelect'), settingsBtn: $('settingsBtn'),
    messages: $('messages'), emptyState: $('emptyState'),
    imgWrap: $('imagePreviewWrap'), imgPreview: $('imagePreview'), removeImgBtn: $('removeImageBtn'),
    imgInput: $('imageInput'), attachBtn: $('attachBtn'),
    input: $('promptInput'), sendBtn: $('sendBtn'),
    modal: $('settingsModal'), closeSettingsBtn: $('closeSettingsBtn'), saveSettingsBtn: $('saveSettingsBtn'),
    themeSelect: $('themeSelect'), liquidToggle: $('liquidToggle'),
    groqKey: $('groqKey'), openrouterKey: $('openrouterKey'), googleKey: $('googleKey'),
    gigachatKey: $('gigachatKey'), gigachatScope: $('gigachatScope'),
    gigachatUrl: $('gigachatUrl'), gigachatOAuthUrl: $('gigachatOAuthUrl'),
    systemPrompt: $('systemPrompt'), useAiRouter: $('useAiRouter')
  };

  const defaultSettings = {
    keys: { groq: '', openrouter: '', google: '', gigachat: '' },
    gigachatScope: 'GIGACHAT_API_PERS',
    gigachatUrl: '',
    gigachatOAuthUrl: '',
    systemPrompt: '',
    useAiRouter: true,
    mode: 'auto',
    selectedModel: 'auto',
    theme: 'dark',
    liquid: true
  };

  const loaded = loadJson(STORE_SETTINGS, {});
  let settings = {
    ...defaultSettings,
    ...loaded,
    keys: { ...defaultSettings.keys, ...(loaded?.keys || {}) }
  };

  let chats = loadJson(STORE_CHATS, []);
  let activeChatId = chats[0]?.id || null;
  let pendingImage = null;
  let abortCtrl = null;

  function loadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  }

  function saveState() {
    try { localStorage.setItem(STORE_SETTINGS, JSON.stringify(settings)); } catch {}
    try {
      localStorage.setItem(STORE_CHATS, JSON.stringify(chats));
    } catch {
      const slim = chats.map((c) => ({ ...c, messages: c.messages.map(({ image, ...m }) => m) }));
      try { localStorage.setItem(STORE_CHATS, JSON.stringify(slim)); } catch {}
    }
  }

  function applyTheme() {
    const th = VALID_THEMES.includes(settings.theme) ? settings.theme : 'dark';
    document.documentElement.setAttribute('data-theme', th);
    document.body.classList.toggle('no-liquid', settings.liquid === false);
  }

  function populateModels() {
    if (!els.modelSelect || !window.VibeRouter?.MODEL_CATALOG) return;
    const catalog = window.VibeRouter.MODEL_CATALOG;
    const providers = window.VibeRouter.PROVIDERS || {};
    els.modelSelect.innerHTML = '';

    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = 'модель: авто-подбор';
    els.modelSelect.appendChild(autoOpt);

    for (const [provKey, models] of Object.entries(catalog)) {
      const group = document.createElement('optgroup');
      const hasKey = Boolean(settings.keys?.[provKey]);
      group.label = `${providers[provKey]?.name || provKey}${hasKey ? ' ✓' : ''}`;
      for (const m of models) {
        const opt = document.createElement('option');
        opt.value = `${provKey}::${m.id}`;
        opt.textContent = m.label;
        group.appendChild(opt);
      }
      els.modelSelect.appendChild(group);
    }

    const wanted = settings.selectedModel || 'auto';
    els.modelSelect.value = [...els.modelSelect.options].some((o) => o.value === wanted) ? wanted : 'auto';
  }

  function getActiveChat() {
    return chats.find((c) => c.id === activeChatId) || null;
  }

  function createChat() {
    const chat = { id: Date.now().toString(36), title: 'новый чат', messages: [] };
    chats.unshift(chat);
    activeChatId = chat.id;
    saveState();
    renderAll();
    closeSidebar();
  }

  function esc(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function renderMd(text) {
    const blocks = [];
    let html = esc(text).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      blocks.push(`<div class="code-wrap"><div class="code-head"><span>${lang || 'code'}</span><button class="copy-btn" type="button">копировать</button></div><pre><code>${code.replace(/\n$/, '')}</code></pre></div>`);
      return `@@CODE${idx}@@`;
    });

    html = html
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/^### (.+)$/gm, '<strong>$1</strong>')
      .replace(/^## (.+)$/gm, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');

    return html.replace(/@@CODE(\d+)@@/g, (_, i) => blocks[i]);
  }

  function makeMsgEl(m) {
    const wrap = document.createElement('div');
    wrap.className = `msg ${m.role}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    if (m.image) {
      const img = document.createElement('img');
      img.src = m.image;
      img.className = 'msg-img';
      bubble.appendChild(img);
    }
    const content = document.createElement('div');
    content.className = 'msg-text';
    content.innerHTML = m.role === 'assistant' ? renderMd(m.text || '') : esc(m.text || '').replace(/\n/g, '<br>');
    bubble.appendChild(content);
    wrap.appendChild(bubble);

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    fillMeta(meta, m.meta);
    wrap.appendChild(meta);

    return { wrap, content, meta };
  }

  function fillMeta(el, meta) {
    el.innerHTML = '';
    if (!meta) return;
    if (meta.status) {
      el.innerHTML = `<span class="badge">${esc(meta.status)}</span>`;
      return;
    }
    if (meta.error) {
      el.innerHTML = `<span class="badge error">ошибка</span>`;
      return;
    }
    if (meta.model) {
      const short = meta.model.split('/').pop().replace(':free', '');
      const parts = [`<span class="badge">${esc(meta.category)} · ${esc(meta.provider)}: ${esc(short)}</span>`];
      if (meta.failed?.length) {
        parts.push(`<span class="badge fallback" title="${esc(meta.failed.join('\n'))}">фоллбэк (${meta.failed.length})</span>`);
      }
      el.innerHTML = parts.join('');
    }
  }

  function renderChats() {
    els.chatList.innerHTML = '';
    chats.forEach((c) => {
      const row = document.createElement('div');
      row.className = `chat-item ${c.id === activeChatId ? 'active' : ''}`;
      const title = document.createElement('span');
      title.textContent = c.title;
      const del = document.createElement('button');
      del.className = 'chat-del';
      del.textContent = '×';
      del.onclick = (e) => {
        e.stopPropagation();
        chats = chats.filter((x) => x.id !== c.id);
        if (activeChatId === c.id) activeChatId = chats[0]?.id || null;
        saveState();
        renderAll();
      };
      row.onclick = () => { activeChatId = c.id; renderAll(); closeSidebar(); };
      row.append(title, del);
      els.chatList.appendChild(row);
    });
  }

  function renderMessages() {
    const chat = getActiveChat();
    els.messages.innerHTML = '';
    if (!chat || !chat.messages.length) {
      els.emptyState.classList.remove('hidden');
      els.messages.appendChild(els.emptyState);
      return;
    }
    els.emptyState.classList.add('hidden');
    chat.messages.forEach((m) => els.messages.appendChild(makeMsgEl(m).wrap));
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function renderAll() {
    applyTheme();
    els.modeSelect.value = settings.mode || 'auto';
    populateModels();
    renderChats();
    renderMessages();
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1024;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function clearImage() {
    pendingImage = null;
    els.imgInput.value = '';
    els.imgWrap.classList.add('hidden');
  }

  async function send() {
    if (abortCtrl) { abortCtrl.abort(); return; }

    const text = els.input.value.trim();
    if (!text && !pendingImage) return;

    let chat = getActiveChat();
    if (!chat) {
      chat = { id: Date.now().toString(36), title: text.slice(0, 32) || 'фото', messages: [] };
      chats.unshift(chat);
      activeChatId = chat.id;
    } else if (!chat.messages.length) {
      chat.title = text.slice(0, 32) || 'фото';
    }

    const userMsg = { role: 'user', text, image: pendingImage };
    chat.messages.push(userMsg);
    els.input.value = '';
    els.input.style.height = 'auto';
    clearImage();

    const botMsg = { role: 'assistant', text: '', meta: { status: 'запускаю роутер...' } };
    chat.messages.push(botMsg);
    saveState();
    renderAll();

    const lastNode = els.messages.lastElementChild;
    const contentEl = lastNode.querySelector('.msg-text');
    const metaEl = lastNode.querySelector('.msg-meta');

    abortCtrl = new AbortController();
    els.sendBtn.textContent = '■';

    try {
      const res = await window.VibeRouter.ask({
        history: chat.messages.slice(0, -1),
        settings,
        signal: abortCtrl.signal,
        onStatus: (status) => fillMeta(metaEl, { status }),
        onToken: (chunk) => {
          botMsg.text += chunk;
          contentEl.innerHTML = renderMd(botMsg.text);
          els.messages.scrollTop = els.messages.scrollHeight;
        }
      });
      botMsg.text = res.text;
      botMsg.meta = res;
      contentEl.innerHTML = renderMd(botMsg.text);
      fillMeta(metaEl, botMsg.meta);
    } catch (err) {
      botMsg.text = botMsg.text || `не вышло: ${err.message}`;
      botMsg.meta = { error: true };
      contentEl.innerHTML = renderMd(botMsg.text);
      fillMeta(metaEl, botMsg.meta);
    } finally {
      abortCtrl = null;
      els.sendBtn.textContent = '↑';
      saveState();
      els.messages.scrollTop = els.messages.scrollHeight;
    }
  }

  function openSidebar() { els.sidebar.classList.add('open'); els.overlay.classList.remove('hidden'); }
  function closeSidebar() { els.sidebar.classList.remove('open'); els.overlay.classList.add('hidden'); }

  function openSettings() {
    els.themeSelect.value = settings.theme || 'dark';
    els.liquidToggle.checked = settings.liquid !== false;
    els.groqKey.value = settings.keys.groq || '';
    els.openrouterKey.value = settings.keys.openrouter || '';
    els.googleKey.value = settings.keys.google || '';
    els.gigachatKey.value = settings.keys.gigachat || '';
    els.gigachatScope.value = settings.gigachatScope || 'GIGACHAT_API_PERS';
    els.gigachatUrl.value = settings.gigachatUrl || '';
    els.gigachatOAuthUrl.value = settings.gigachatOAuthUrl || '';
    els.systemPrompt.value = settings.systemPrompt || '';
    els.useAiRouter.checked = settings.useAiRouter !== false;
    els.modal.classList.remove('hidden');
  }

  els.menuBtn.onclick = openSidebar;
  els.overlay.onclick = closeSidebar;
  els.newChatBtn.onclick = createChat;
  els.clearChatsBtn.onclick = () => {
    if (!confirm('удалить все чаты?')) return;
    chats = []; activeChatId = null; saveState(); renderAll(); closeSidebar();
  };

  els.modeSelect.onchange = () => {
    settings.mode = els.modeSelect.value;
    settings.selectedModel = 'auto';
    els.modelSelect.value = 'auto';
    saveState();
  };

  els.modelSelect.onchange = () => {
    settings.selectedModel = els.modelSelect.value;
    saveState();
  };

  els.themeSelect.onchange = () => {
    settings.theme = els.themeSelect.value;
    applyTheme();
  };

  els.liquidToggle.onchange = () => {
    settings.liquid = els.liquidToggle.checked;
    applyTheme();
  };

  els.settingsBtn.onclick = openSettings;
  els.closeSettingsBtn.onclick = () => els.modal.classList.add('hidden');
  els.modal.onclick = (e) => { if (e.target === els.modal) els.modal.classList.add('hidden'); };

  els.saveSettingsBtn.onclick = () => {
    settings.theme = els.themeSelect.value;
    settings.liquid = els.liquidToggle.checked;
    settings.keys = {
      groq: els.groqKey.value.trim(),
      openrouter: els.openrouterKey.value.trim(),
      google: els.googleKey.value.trim(),
      gigachat: els.gigachatKey.value.trim()
    };
    settings.gigachatScope = els.gigachatScope.value;
    settings.gigachatUrl = els.gigachatUrl.value.trim();
    settings.gigachatOAuthUrl = els.gigachatOAuthUrl.value.trim();
    settings.systemPrompt = els.systemPrompt.value.trim();
    settings.useAiRouter = els.useAiRouter.checked;
    saveState();
    applyTheme();
    populateModels();
    els.modal.classList.add('hidden');
  };

  els.attachBtn.onclick = () => els.imgInput.click();
  els.removeImgBtn.onclick = clearImage;
  els.imgInput.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pendingImage = await compressImage(file);
    els.imgPreview.src = pendingImage;
    els.imgWrap.classList.remove('hidden');
  };

  els.input.oninput = () => {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 130) + 'px';
  };
  els.input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) {
      e.preventDefault();
      send();
    }
  };
  els.sendBtn.onclick = send;

  els.messages.onclick = async (e) => {
    const btn = e.target.closest('.copy-btn');
    if (!btn) return;
    const code = btn.closest('.code-wrap')?.querySelector('code')?.textContent || '';
    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = 'готово';
      setTimeout(() => (btn.textContent = 'копировать'), 1400);
    } catch {}
  };

  renderAll();
})();
