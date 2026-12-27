import FitParser from 'fit-file-parser';
self.onmessage = async (e) => {
  const { buf, opts } = e.data;
  const t0 = performance.now();
  try {
    const data = await new FitParser(opts).parseAsync(buf);
    const t1 = performance.now();
    self.postMessage({ ok: true, parseMs: t1 - t0, data: { records: data.records, sessions: data.sessions } });
  } catch (err) {
    self.postMessage({ ok: false, err: String((err && err.message) || err), parseMs: performance.now() - t0 });
  }
};
