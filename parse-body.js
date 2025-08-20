module.exports = function parseJSONBody(req, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      let body = '';
      let finished = false;
  
      const onData = chunk => {
        body += chunk;
        console.log('[parse-body] got chunk size=', chunk.length);
      };
  
      const onEnd = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (!body) return resolve({});
        try {
          const parsed = JSON.parse(body);
          console.log('[parse-body] parsed body ok');
          resolve(parsed);
        } catch (err) {
          console.log('[parse-body] JSON parse error', err.message);
          reject(err);
        }
      };
  
      const onErr = (err) => {
        if (finished) return;
        finished = true;
        cleanup();
        console.log('[parse-body] stream error', err && err.message);
        reject(err);
      };
  
      req.on('data', onData);
      req.on('end', onEnd);
      req.on('error', onErr);
  
      const to = setTimeout(() => {
        if (finished) return;
        finished = true;
        cleanup();
        const err = new Error('Body parse timeout');
        console.log('[parse-body] timeout');
        reject(err);
      }, timeoutMs);
  
      function cleanup() {
        clearTimeout(to);
        req.removeListener('data', onData);
        req.removeListener('end', onEnd);
        req.removeListener('error', onErr);
      }
    });
  };
  