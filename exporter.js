(function () {
  function imgToDataUrl(imgEl) {
    try {
      if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return null;
      if (imgEl.src && imgEl.src.startsWith('data:')) return imgEl.src;
      const c = document.createElement('canvas');
      c.width = imgEl.naturalWidth;
      c.height = imgEl.naturalHeight;
      c.getContext('2d').drawImage(imgEl, 0, 0);
      return c.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  }

  async function fetchTextSafe(path) {
    try {
      const res = await fetch(path);
      return res.ok ? await res.text() : '';
    } catch (e) {
      return '';
    }
  }

  window.exportViewOnlyHTML = async function () {
    const dataCopy = JSON.parse(JSON.stringify(AppState.data || {}));
    const logoData = imgToDataUrl(document.getElementById('brand-logo'));
    const heroData = imgToDataUrl(document.getElementById('hero-poster'));
    const vipData = imgToDataUrl(document.getElementById('vip-poster-img'));
    if (logoData) dataCopy.logoUrl = logoData;
    if (heroData) dataCopy.mainPosterUrl = heroData;
    if (vipData) dataCopy.vipPosterUrl = vipData;

    const [css, actionsJs, appJs, calJs, modalsJs] = await Promise.all([
      fetchTextSafe('./styles.css'),
      fetchTextSafe('./actions.js'),
      fetchTextSafe('./app.js'),
      fetchTextSafe('./calendar.js'),
      fetchTextSafe('./modals.js'),
    ]);

    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('#btn-toggle-edit, #btn-open-settings, #btn-export-html, #btn-export-viewonly, .edit-only, .edit-only-block').forEach((el) => el.remove());
    clone.querySelectorAll('[data-editable]').forEach((el) => el.removeAttribute('contenteditable'));
    clone.querySelector('body').classList.remove('is-editing');
    clone.querySelectorAll('link[href="./styles.css"], script[src^="./"]').forEach((el) => el.remove());

    const head = clone.querySelector('head');
    if (css) {
      const styleEl = document.createElement('style');
      styleEl.textContent = css + '\n.edit-only, .edit-only-block { display: none !important; }\n';
      head.appendChild(styleEl);
    }

    const body = clone.querySelector('body');
    const inlineScript = document.createElement('script');
    const safeJson = JSON.stringify(dataCopy).replace(/<\/script/gi, '<\\/script');
    inlineScript.textContent = [
      'window.VIEW_ONLY = true;',
      'window.INITIAL_DATA = ' + safeJson + ';',
      actionsJs,
      appJs,
      calJs,
      modalsJs,
    ].join('\n\n');
    body.appendChild(inlineScript);

    const html = '<!DOCTYPE html>\n' + clone.outerHTML;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `壹出好戏剧团_仅浏览版_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  window.exportEditableHTML = async function () {
    const dataCopy = JSON.parse(JSON.stringify(AppState.data || {}));
    const logoData = imgToDataUrl(document.getElementById('brand-logo'));
    const heroData = imgToDataUrl(document.getElementById('hero-poster'));
    const vipData = imgToDataUrl(document.getElementById('vip-poster-img'));
    if (logoData) dataCopy.logoUrl = logoData;
    if (heroData) dataCopy.mainPosterUrl = heroData;
    if (vipData) dataCopy.vipPosterUrl = vipData;

    const [css, actionsJs, appJs, calJs, modalsJs, extractorJs, exporterJs] = await Promise.all([
      fetchTextSafe('./styles.css'),
      fetchTextSafe('./actions.js'),
      fetchTextSafe('./app.js'),
      fetchTextSafe('./calendar.js'),
      fetchTextSafe('./modals.js'),
      fetchTextSafe('./extractor.js'),
      fetchTextSafe('./exporter.js'),
    ]);

    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('[data-editable]').forEach((el) => el.removeAttribute('contenteditable'));
    clone.querySelector('body').classList.remove('is-editing');
    clone.querySelectorAll('link[href="./styles.css"], script[src^="./"]').forEach((el) => el.remove());

    const head = clone.querySelector('head');
    if (css) {
      const styleEl = document.createElement('style');
      styleEl.textContent = css;
      head.appendChild(styleEl);
    }

    const body = clone.querySelector('body');
    const inlineScript = document.createElement('script');
    const safeJson = JSON.stringify(dataCopy).replace(/<\/script/gi, '<\\/script');
    inlineScript.textContent = [
      'window.INITIAL_DATA = ' + safeJson + ';',
      actionsJs,
      appJs,
      calJs,
      modalsJs,
      extractorJs,
      exporterJs,
    ].join('\n\n');
    body.appendChild(inlineScript);

    const html = '<!DOCTYPE html>\n' + clone.outerHTML;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `壹出好戏剧团_可编辑版_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
})();
