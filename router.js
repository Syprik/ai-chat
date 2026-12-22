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
    }
  };

  const CHAINS = {
    simple: [
      { provider: 'groq', model: 'openai/gpt-oss-20b' },
      { provider: 'google', model: 'gemini-3.5-flash-lite' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    code: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'openrouter', model: 'recursive/flint-v1.1:free' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    reasoning: [
      { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
      { provider: 'google', model: 'gemini-3.1-pro-preview' },
      { provider: 'groq', model: 'openai/gpt-oss-120b' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    long: [
      { provider: 'openrouter', model: 'z-ai/glm-5.3:free' },
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'openrouter/free' }
    ],
    vision: [
      { provider: 'google', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'nvidia/nemotron-3.5-super-vl:free' },
      { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' }
    ]
  };

  const CLASSIFIERS = [
    { provider: 'groq', model: 'openai/gpt-oss-20b' },
    { provider: 'google', model: 'gemini-3.5-flash-lite' },
    { provider: 'openrouter', model: 'openrouter/free' }
  ];

  function heuristicClassify(text, hasImage, totalChars) {
    if (hasImage) return 'vision';
    if (totalChars > 4000) return 'long';
    const t = text.trim().toLowerCase();
    if (/```|function |const |let |def |import |html|css|python|javascript|sql|код|скрипт|баг|ошибк|перепиши|сверстай/.test(t)) {
      return 'code';
    }
    if (/реши|докажи|задач|физик|матем|сравни|анализ|подробно|стратег|логик|почему так/.test(t)) {
      return 'reasoning';
    }
    return 'simple';
  }

  async function classify(text, hasImage, totalChars, settings) {
    if (settings.mode && settings.mode !== 'auto') {
      return { category: settings.mode, via: 'manual' };
    }
    if (hasImage) return { category: 'vision', via: 'fast' };
    if (totalChars > 4500) return { category: 'long', via: 'fast' };

    const t = text.trim();
    if (t.length < 24 && !/[{}[\]<>`=+*/]|код|реши|задач|баг/i.test(t)) {
      return { category: 'simple', via: 'fast' };
    }

    if (settings.useAiRouter) {
      for (const c of CLASSIFIERS) {
        const key = settings.keys[c.provider];
        if (!key) continue;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 4500);
          const res = await fetch(PROVIDERS[c.provider].url, {
            method: 'POST',
            headers: PROVIDERS[c.provider].headers(key),
            signal: ctrl.signal,
            body: JSON.stringify({
              model: c.model,
              temperature: 0,
              max_tokens: 10,
              messages: [
                {
                  role: 'system',
                  content: 'Classify the user prompt into ONE word: simple, code, reasoning, or long. Reply with ONLY that single lowercase word.'
                },
                { role: 'user', content: t.slice(0, 800) }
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

  async function streamRequest(candidate, apiKey, messages, onToken, externalSignal) {
    const prov = PROVIDERS[candidate.provider];
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    if (externalSignal) externalSignal.addEventListener('abort', onAbort, { once: true });

    let gotFirstByte = false;
    const timeout = setTimeout(() => {
      if (!gotFirstByte) ctrl.abort();
    }, 12000);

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
        throw new Error(`${res.status} ${errText.slice(0, 120)}`);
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
        if (!gotFirstByte) {
          gotFirstByte = true;
          clearTimeout(timeout);
        }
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

  async function ask({ history, settings, onStatus, onToken, signal }) {
    const last = history[history.length - 1];
    const hasImage = Boolean(last?.image);
    const totalChars = history.reduce((acc, m) => acc + (m.text?.length || 0), 0);

    onStatus?.('подбираю модель...');
    const route = await classify(last?.text || '', hasImage, totalChars, settings);

    let chain = (CHAINS[route.category] || CHAINS.simple).filter((c) => settings.keys[c.provider]);

    if (!chain.length) {
      if (hasImage) {
        throw new Error('для картинок нужен ключ google или openrouter (вбей в ⚙️)');
      }
      throw new Error('нет ни одного рабочего api-ключа — открой ⚙️ сверху и добавь хоть один');
    }

    const failed = [];
    const allowVision = route.category === 'vision';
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
        const text = await streamRequest(
          candidate,
          settings.keys[candidate.provider],
          messages,
          onToken,
          signal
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

  return { ask, CHAINS };
})();