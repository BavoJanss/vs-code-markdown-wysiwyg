// Runs inside the VS Code webview. The VS Code TextDocument is the source of truth:
// edits are sent to the extension, and document changes come back as 'update' messages.
(function () {
  const vscode = acquireVsCodeApi();
  const body = document.body;

  const isDark = () =>
    body.classList.contains('vscode-dark') ||
    (body.classList.contains('vscode-high-contrast') && !body.classList.contains('vscode-high-contrast-light'));

  const editor = new toastui.Editor({
    el: document.getElementById('editor'),
    height: '100%',
    initialEditType: 'wysiwyg',
    hideModeSwitch: true, // use "Open Markdown Source" (VS Code's own editor) for raw Markdown
    usageStatistics: false,
    theme: isDark() ? 'dark' : 'light',
  });

  // Follow VS Code theme switches live.
  const root = document.querySelector('.toastui-editor-defaultUI');
  new MutationObserver(() => root && root.classList.toggle('toastui-editor-dark', isDark()))
    .observe(body, { attributes: true, attributeFilter: ['class'] });

  // YAML front matter (--- ... ---) isn't Markdown: the editor would render it as text and
  // rewrite it. Keep it out of the editor, show it read-only above, and re-attach it verbatim.
  const FRONT_MATTER = /^(\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$))(?:[ \t]*\r?\n)*/;
  let frontMatter = '';
  const fmBox = document.createElement('details');
  fmBox.id = 'front-matter';
  fmBox.hidden = true;
  fmBox.innerHTML = '<summary>Front matter (read-only here; edit via Open Markdown Source)</summary><pre></pre>';
  body.insertBefore(fmBox, body.firstChild);
  const fmPre = fmBox.querySelector('pre');

  function splitFrontMatter(text) {
    const m = FRONT_MATTER.exec(text);
    frontMatter = m ? m[0] : '';
    fmBox.hidden = !m;
    if (m) fmPre.textContent = m[1].replace(/^\uFEFF/, '').trimEnd();
    return m ? text.slice(m[0].length) : text;
  }
  const fullText = () => frontMatter + editor.getMarkdown();

  // Markdown as last synced with the document (after the editor's own normalisation).
  // Only real user edits that change this are sent, so opening a file never marks it dirty.
  let lastSynced = null;
  let timer = null;

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (lastSynced === null) return;
    const md = fullText();
    if (md === lastSynced) return;
    lastSynced = md;
    vscode.postMessage({ type: 'edit', text: md });
  }

  editor.on('change', () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
  });
  editor.on('blur', flush);

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (msg.type !== 'update' || msg.text === lastSynced) return;
    // The document changed outside this view (undo, other editor, git…): it wins.
    clearTimeout(timer);
    timer = null;
    editor.setMarkdown(splitFrontMatter(msg.text), false);
    lastSynced = fullText();
  });

  // Route undo/redo/save through VS Code so there's one undo stack (the document's) and
  // pending keystrokes are always written before saving. Capture phase + stopImmediatePropagation
  // keeps the editor's own history and VS Code's default key forwarding from also handling it.
  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    let type = null;
    if (k === 'z') type = e.shiftKey ? 'redo' : 'undo';
    else if (k === 'y' && !e.shiftKey) type = 'redo';
    else if (k === 's' && !e.shiftKey) type = 'save';
    if (!type) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    flush();
    vscode.postMessage({ type });
  }, true);

  vscode.postMessage({ type: 'ready' });
})();
