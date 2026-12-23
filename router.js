window.VibeRouter = (() => {
  const DEFAULT_GIGACHAT_URL = 'https://api.giga.chat/v1/chat/completions';
  const DEFAULT_GIGACHAT_OAUTH = 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth';

  const PROVIDERS = {
    groq: {
      name: 'Groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      headers: (key) => ({ Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' })
    },
    openrouter: {
      name: 'OpenRouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: (key) => ({
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': location.href,
        'X-Title': 'VibeAI Router'
      })
    },
    google: {
      name: 'Google',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      headers: (key) => ({ Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' })
    },
    gigachat: {
      name: 'GigaChat',
      url: DEFAULT_GIGACHAT_URL,
      oauthUrl: DEFAULT_GIGACHAT_OAUTH,
      headers: (token) => ({
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      })
    }
  };

  // Каталог всех доступных моделей по провайдерам (для ручного выбора и роутера)
  const MODEL_CATALOG = {
    groq: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (быстрая)' },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
      { id: 'meta-llama/llama-4-maverick-17b-128e-instruct', label: 'Llama 4 Maverick 17B' },
      { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B (vision)' },
      { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
      { id: 'deepseek-r1-distill-llama-70b', label: 'DeepSeek R1 Distill 70B' },
      { id: 'gemma2-9b-it', label: 'Gemma 2 9B' }
    ],
    openrouter: [
      { id: 'openrouter/free', label: 'OpenRouter Free (auto)' },
      { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3 (free)' },
      { id: 'recursive/flint-v1.1:free', label: 'Flint v1.1 (free)' },
      { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra 550B (free)' },
      { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL (free, vision)' },
      { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B (free, vision)' },
      { id: 'deepseek/deepseek-r1:free', label: 'DeepSeek R1 (free)' },
      { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (free)' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (free)' },
      { id: 'qwen/qwen-2.5-coder-32b-instruct:free', label: 'Qwen 2.5 Coder 32B (free)' }
    ],
    google: [
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
      { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' }
    ],
    gigachat: [
      { id: 'GigaChat-2-Max', label: 'GigaChat 2 Max (флагман)' },
      { id: 'GigaChat-2-Pro', label: 'GigaChat 2 Pro' },
      { id: 'GigaChat-2', label: 'GigaChat 2 (быстрая)' },
      { id: 'GigaChat-Max', label: 'GigaChat Max' },
      { id: 'GigaChat-Pro', label: 'GigaChat Pro' },
      { id: 'GigaChat', label: 'GigaChat (базовая)' }
    ]
  };

  // Улучшенные цепочки фоллбэк-моделей по категориям
  const CHAINS = {
    simple: [
      { provider: 'groq', model: 'openai/gpt-oss-20b' },
      { provider: 'google', model: 'gemini-3.5-flash-lite' },
      { provider: 'groq', model: 'llama-3.1-8b-instant' },
      { provider: 'gigachat', model: 'GigaChat-2' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    code: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct:free' },
      { provider: 'openrouter', model: 'recursive/flint-v1.1:free' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'gigachat', model: 'GigaChat-2-Pro' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    reasoning: [
      { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
      { provider: 'google', model: 'gemini-3.1-pro-preview' },
      { provider: 'groq', model: 'deepseek-r1-distill-llama-70b' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'google', model: 'gemini-2.5-pro' },
      { provider: 'gigachat', model: 'GigaChat-2-Max' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    long: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'google', model: 'gemini-2.5-flash' },
      { provider: 'gigachat', model: 'GigaChat-2-Max' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    vision: [
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'google', model: 'gemini-2.5-flash' },
      { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct' },
      { provider: 'openrouter', model: 'nvidia/nemotron-3.5-super-vl:free' },
      { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' }
    ]
  };

  const CLASSIFIERS = [
    { provider: 'groq', model: 'openai/gpt-oss-20b' },
    { provider: 'google', model: 'gemini-3.5-flash-lite' },
    { provider: 'groq', model: 'llama-3.1-8b-instant' },
    { provider: 'gigachat', model: 'GigaChat-2' },
    { provider: 'openrouter', model: 'openrouter/free' }
  ];

  // Таймауты (увеличены для стабильности, особенно для изображений)
  const TIMEOUTS = {
    oauth: 20000,
    classifier: 12000,
    firstByte: 45000,
    firstByteVision: 90000,
    streamIdle: 60000
  };

  // Кэш OAuth-токена GigaChat в памяти
  let gigaTokenCache = { authKey: '', scope: '', token: '', expiresAt: 0 };

  function makeRqUID() {
    if (crypto?.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async function resolveGigaChatToken(settings) {
    const rawKey = (settings.keys?.gigachat || '').trim();
    if (!rawKey) throw new Error('не задан ключ GigaChat');

    // Если пользователь вставил уже готовый Bearer / JWT access_token
    if (rawKey.startsWith('eyJ') || rawKey.toLowerCase().startsWith('bearer ')) {
      return rawKey.replace(/^bearer\s+/i, '').trim();
    }

    const scope = settings.gigachatScope || 'GIGACHAT_API_PERS';
    const now = Date.now();
    if (
      gigaTokenCache.token &&
      gigaTokenCache.authKey === rawKey &&
      gigaTokenCache.scope === scope &&
      gigaTokenCache.expiresAt > now + 30000
    ) {
      return gigaTokenCache.token;
    }

    const oauthUrl = (settings.gigachatOAuthUrl || DEFAULT_GIGACHAT_OAUTH).trim();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUTS.oauth);

    try {
      const res = await fetch(oauthUrl, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          RqUID: makeRqUID(),
          Authorization: rawKey.toLowerCase().startsWith('basic ') ? rawKey : `Basic ${rawKey}`
        },
        body: `scope=${encodeURIComponent(scope)}`
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`OAuth ${res.status} ${errText.slice(0, 120)}`);
      }
      const data = await res.json();
      if (!data.access_token) throw new Error('OAuth не вернул access_token');
      gigaTokenCache = {
        authKey: rawKey,
        scope,
        token: data.access_token,
        expiresAt: data.expires_at ? Number(data.expires_at) : now + 25 * 60 * 1000
      };
      return gigaTokenCache.token;
    } finally {
      clearTimeout(timer);
    }
  }

  function getProviderUrl(provider, settings) {
    if (provider === 'gigachat' && settings.gigachatUrl?.trim()) {
      return settings.gigachatUrl.trim();
    }
    return PROVIDERS[provider].url;
  }

  function heuristicClassify(text, hasImage, totalChars) {
    if (hasImage) return 'vision';
    if (totalChars > 3800) return 'long';
    const t = text.trim().toLowerCase();
    if (/```|function\s|const\s|let\s|var\s|class\s|def\s|import\s|export\s|async\s|html|css|python|javascript|typescript|sql|bash|powershell|api|json|regex|код|скрипт|баг|ошибк|перепиши|сверстай|рефактор|дебаг|функци|алгоритм/.test(t)) {
      return 'code';
    }
    if (/реши|докажи|задач|физик|матем|уравнен|интеграл|сравни|анализ|подробно|стратег|логик|почему так|объясни подробно|плюсы и минусы|рассчитай|оцени|спроектир/.test(t)) {
      return 'reasoning';
    }
    return 'simple';
  }

  async function classify(text, hasImage, totalChars, settings) {
    if (settings.mode && settings.mode !== 'auto') {
      return { category: settings.mode, via: 'manual' };
    }
    if (hasImage) return { category: 'vision', via: 'fast' };
    if (totalChars > 4200) return { category: 'long', via: 'fast' };

    const t = text.trim();
    if (t.length < 22 && !/[{}[\]<>`=+*/]|код|реши|задач|баг|sql|api/i.test(t)) {
      return { category: 'simple', via: 'fast' };
    }

    if (settings.useAiRouter) {
      for (const c of CLASSIFIERS) {
        const key = settings.keys[c.provider];
        if (!key) continue;
        try {
          const authKey = c.provider === 'gigachat' ? await resolveGigaChatToken(settings) : key;
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), TIMEOUTS.classifier);
          const res = await fetch(getProviderUrl(c.provider, settings), {
            method: 'POST',
            headers: PROVIDERS[c.provider].headers(authKey),
            signal: ctrl.signal,
            body: JSON.stringify({
              model: c.model,
              temperature: 0,
              max_tokens: 12,
              messages: [
                {
                  role: 'system',
                  content: 'Classify the user prompt into ONE word: simple, code, reasoning, or long. Reply with ONLY that single lowercase word.'
                },
                { role: 'user', content: t.slice(0, 1000) }
              ]
            })
          });
          clearTimeout(timer);
          if (!res.ok) continue;
          const data = await res.json();
          const raw = (data.choices?.[0]?.message?.content || '').toLowerCase();
          const match = raw.match(/\b(simple|code|reasoning|long)\b/);
          if (match) return { category: match[1], via: `ai:${c.provider}` };
        } catch {
          // тихо пробуем следующий классификатор
        }
      }
    }

    return { category: heuristicClassify(t, hasImage, totalChars), via: 'heuristic' };
  }

  function formatMessages(history, systemPrompt, allowVision) {
    const out = [];
    if (systemPrompt?.trim()) {
      out.push({ role: 'system', content: systemPrompt.trim() });
    }
    for (const m of history) {
      if (m.image && allowVision) {
        out.push({
          role: m.role,
          content: [
            { type: 'text', text: m.text || 'что на этой картинке?' },
            { type: 'image_url', image_url: { url: m.image } }
          ]
        });
      } else {
        out.push({ role: m.role, content: m.text || '' });
      }
    }
    return out;
  }

  async function streamRequest(candidate, apiKey, messages, onToken, externalSignal, { isVision = false, settings = {} } = {}) {
    const prov = PROVIDERS[candidate.provider];
    const url = getProviderUrl(candidate.provider, settings);
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    if (externalSignal) externalSignal.addEventListener('abort', onAbort, { once: true });

    let gotFirstByte = false;
    const firstByteMs = isVision ? TIMEOUTS.firstByteVision : TIMEOUTS.firstByte;
    let timeout = setTimeout(() => {
      if (!gotFirstByte) ctrl.abort();
    }, firstByteMs);

    const resetIdleTimeout = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => ctrl.abort(), TIMEOUTS.streamIdle);
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: prov.headers(apiKey),
        signal: ctrl.signal,
        body: JSON.stringify({
          model: candidate.model,
          messages,
          stream: true
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`${res.status} ${errText.slice(0, 140)}`);
      }

      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('text/event-stream') && !res.body) {
        const json = await res.json();
        const full = json.choices?.[0]?.message?.content || '';
        gotFirstByte = true;
        clearTimeout(timeout);
        if (full) onToken(full);
        return full;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let full = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!gotFirstByte) gotFirstByte = true;
        resetIdleTimeout();
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              full += delta;
              onToken(delta);
            }
          } catch {
            // битый кусок json пропускаем
          }
        }
      }

      if (!full.trim()) throw new Error('пустой ответ от модели');
      return full;
    } finally {
      clearTimeout(timeout);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
    }
  }

  function parseSelectedModel(selectedModel) {
    if (!selectedModel || selectedModel === 'auto') return null;
    const sep = selectedModel.indexOf('::');
    if (sep === -1) return null;
    const provider = selectedModel.slice(0, sep);
    const model = selectedModel.slice(sep + 2);
    if (!PROVIDERS[provider] || !model) return null;
    return { provider, model };
  }

  async function ask({ history, settings, onStatus, onToken, signal }) {
    const last = history[history.length - 1];
    const hasImage = Boolean(last?.image);
    const totalChars = history.reduce((acc, m) => acc + (m.text?.length || 0), 0);

    const manual = parseSelectedModel(settings.selectedModel);
    let route;
    let chain = [];

    if (manual) {
      route = { category: hasImage ? 'vision' : 'manual', via: `model:${manual.provider}` };
      const baseChain = (CHAINS[hasImage ? 'vision' : 'simple'] || []).filter(
        (c) => settings.keys[c.provider] && !(c.provider === manual.provider && c.model === manual.model)
      );
      if (settings.keys[manual.provider]) {
        chain = [manual, ...baseChain];
      } else {
        throw new Error(`не задан ключ для провайдера ${PROVIDERS[manual.provider].name} — открой настройки`);
      }
    } else {
      onStatus?.('подбираю модель...');
      route = await classify(last?.text || '', hasImage, totalChars, settings);
      chain = (CHAINS[route.category] || CHAINS.simple).filter((c) => settings.keys[c.provider]);
    }

    if (!chain.length) {
      if (hasImage) {
        throw new Error('для картинок нужен ключ google, groq (Llama 4 Scout) или openrouter');
      }
      throw new Error('нет ни одного рабочего api-ключа — открой настройки и добавь хоть один');
    }

    const failed = [];
    const allowVision = hasImage || route.category === 'vision';
    const messages = formatMessages(history, settings.systemPrompt, allowVision);

    for (const candidate of chain) {
      if (signal?.aborted) throw new Error('отменено');
      const shortModel = candidate.model.split('/').pop().replace(':free', '');
      onStatus?.(
        failed.length
          ? `фоллбэк → ${candidate.provider}: ${shortModel}...`
          : `[${route.category}] ${candidate.provider}: ${shortModel}...`
      );

      try {
        const authKey = candidate.provider === 'gigachat'
          ? await resolveGigaChatToken(settings)
          : settings.keys[candidate.provider];

        const text = await streamRequest(
          candidate,
          authKey,
          messages,
          onToken,
          signal,
          { isVision: allowVision, settings }
        );
        return {
          text,
          category: route.category,
          routeVia: route.via,
          provider: candidate.provider,
          model: candidate.model,
          failed
        };
      } catch (err) {
        if (signal?.aborted) throw new Error('отменено');
        failed.push(`${candidate.provider}/${shortModel}: ${err.message}`);
      }
    }

    throw new Error('все модели в цепочке отвалились:\n' + failed.join('\n'));
  }

  return { ask, CHAINS, MODEL_CATALOG, PROVIDERS };
})();
