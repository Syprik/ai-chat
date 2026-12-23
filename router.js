window.VibeRouter = (() => {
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
      url: 'https://api.aistudio.giga.chat/v1/chat/completions',
      headers: (key) => ({
        Authorization: `Bearer ${key.replace(/^bearer\s+/i, '').trim()}`,
        'Content-Type': 'application/json'
      })
    }
  };

  // Каталог доступных моделей по провайдерам
  const MODEL_CATALOG = {
    groq: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (быстрая)' },
      { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B' }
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
      { id: 'GigaChat-4-708B-A41B', label: 'GigaChat 4 708B (умная)' },
      { id: 'GigaChat-4-37B-A4B', label: 'GigaChat 4 37B (быстрая)' }
    ]
  };

  // Цепочки фоллбэк-моделей по категориям
  const CHAINS = {
    simple: [
      { provider: 'groq', model: 'openai/gpt-oss-20b' },
      { provider: 'groq', model: 'qwen/qwen3.8-27b' },
      { provider: 'gigachat', model: 'GigaChat-4-37B-A4B' },
      { provider: 'google', model: 'gemini-3.5-flash-lite' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    code: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'groq', model: 'qwen/qwen3.8-27b' },
      { provider: 'gigachat', model: 'GigaChat-4-708B-A41B' },
      { provider: 'gigachat', model: 'GigaChat-4-37B-A4B' },
      { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct:free' },
      { provider: 'openrouter', model: 'recursive/flint-v1.1:free' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    reasoning: [
      { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'groq', model: 'qwen/qwen3.8-27b' },
      { provider: 'gigachat', model: 'GigaChat-4-708B-A41B' },
      { provider: 'google', model: 'gemini-3.1-pro-preview' },
      { provider: 'google', model: 'gemini-2.5-pro' },
      { provider: 'gigachat', model: 'GigaChat-4-37B-A4B' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    long: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'gigachat', model: 'GigaChat-4-708B-A41B' },
      { provider: 'google', model: 'gemini-2.5-flash' },
      { provider: 'gigachat', model: 'GigaChat-4-37B-A4B' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    vision: [
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'google', model: 'gemini-2.5-flash' },
      { provider: 'openrouter', model: 'nvidia/nemotron-3.5-super-vl:free' },
      { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' }
    ]
  };

  const CLASSIFIERS = [
    { provider: 'groq', model: 'openai/gpt-oss-20b' },
    { provider: 'groq', model: 'qwen/qwen3.8-27b' },
    { provider: 'gigachat', model: 'GigaChat-4-37B-A4B' },
    { provider: 'google', model: 'gemini-3.5-flash-lite' },
    { provider: 'openrouter', model: 'openrouter/free' }
  ];

  const TIMEOUTS = {
    classifier: 12000,
    firstByte: 45000,
    firstByteVision: 90000,
    streamIdle: 60000
  };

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
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), TIMEOUTS.classifier);
          const res = await fetch(PROVIDERS[c.provider].url, {
            method: 'POST',
            headers: PROVIDERS[c.provider].headers(key),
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

  async function streamRequest(candidate, apiKey, messages, onToken, externalSignal, { isVision = false, onReasoning } = {}) {
    const prov = PROVIDERS[candidate.provider];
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
      const res = await fetch(prov.url, {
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
        const msg = json.choices?.[0]?.message || {};
        const full = msg.content || '';
        const reasoning = msg.reasoning_content || msg.reasoning || '';
        gotFirstByte = true;
        clearTimeout(timeout);
        if (reasoning && onReasoning) onReasoning(reasoning);
        if (full) onToken(full);
        return { text: full, reasoning };
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let full = '';
      let reasoning = '';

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
            const deltaObj = parsed.choices?.[0]?.delta || {};
            const rDelta = deltaObj.reasoning_content || deltaObj.reasoning;
            if (rDelta) {
              reasoning += rDelta;
              if (onReasoning) onReasoning(rDelta);
            }
            const delta = deltaObj.content;
            if (delta) {
              full += delta;
              onToken(delta);
            }
          } catch {
            // битый кусок json пропускаем
          }
        }
      }

      if (!full.trim() && !reasoning.trim()) throw new Error('пустой ответ от модели');
      return { text: full, reasoning };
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

  async function ask({ history, settings, onStatus, onToken, onReasoning, signal }) {
    const last = history[history.length - 1];
    const hasImage = Boolean(last?.image);
    const totalChars = history.reduce((acc, m) => acc + (m.text?.length || 0), 0);

    const manual = parseSelectedModel(settings.selectedModel);
    let route;
    let chain = [];

    if (manual) {
      route = { category: hasImage ? 'vision' : 'manual', via: `model:${manual.provider}` };
      if (!settings.keys[manual.provider]) {
        throw new Error(`не задан ключ для провайдера ${PROVIDERS[manual.provider].name} — открой настройки`);
      }
      const fallback = [];
      // Если выбрана умная GigaChat 708B — первым фоллбэком ставим быструю 37B
      if (manual.provider === 'gigachat' && manual.model === 'GigaChat-4-708B-A41B') {
        fallback.push({ provider: 'gigachat', model: 'GigaChat-4-37B-A4B' });
      }
      const baseChain = (CHAINS[hasImage ? 'vision' : 'simple'] || []).filter(
        (c) =>
          settings.keys[c.provider] &&
          !(c.provider === manual.provider && c.model === manual.model) &&
          !fallback.some((f) => f.provider === c.provider && f.model === c.model)
      );
      chain = [manual, ...fallback, ...baseChain];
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
        const out = await streamRequest(
          candidate,
          settings.keys[candidate.provider],
          messages,
          onToken,
          signal,
          { isVision: allowVision, onReasoning }
        );
        return {
          text: out.text,
          reasoning: out.reasoning || '',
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
