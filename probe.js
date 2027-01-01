const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => {
  for (let i = 0; i < 3; i++) {
    const t = Date.now();
    try { const r = await fetch(`${B}/status`, { signal: AbortSignal.timeout(90000) }); const s = await r.text(); let j = null; try { j = JSON.parse(s); } catch {}
      console.log('ST', i, r.status, `${Date.now() - t}ms`, j ? `ok=${j.ok} up=${j.upSince} version=${j.version} problems=${JSON.stringify(j.problems)} warnings=${JSON.stringify(j.warnings).slice(0, 300)}` : 'NOT JSON: ' + s.replace(/\s+/g, ' ').slice(0, 300), 'x-render', r.headers.get('x-render-routing'));
    } catch (e) { console.log('ST', i, 'ERR', `${Date.now() - t}ms`, e.message); }
    await new Promise((r) => setTimeout(r, 5000));
  }
})();
