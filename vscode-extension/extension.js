// @ts-check
const vscode = require('vscode');

const VIEW_TYPE = 'markdownWysiwyg.editor';

/** @implements {vscode.CustomTextEditorProvider} */
class MarkdownWysiwygProvider {
  /** @param {vscode.ExtensionContext} context */
  constructor(context) {
    this.context = context;
  }

  /**
   * @param {vscode.TextDocument} document
   * @param {vscode.WebviewPanel} panel
   */
  resolveCustomTextEditor(document, panel) {
    const webview = panel.webview;
    const mediaRoot = vscode.Uri.joinPath(this.context.extensionUri, 'media');
    const docDir = vscode.Uri.joinPath(document.uri, '..');

    webview.options = {
      enableScripts: true,
      // docDir + workspace folders so relative images in the Markdown can be displayed.
      localResourceRoots: [
        mediaRoot,
        docDir,
        ...(vscode.workspace.workspaceFolders || []).map((f) => f.uri),
      ],
    };
    webview.html = this.getHtml(webview, mediaRoot, docDir);

    // Text we last wrote into the document on behalf of the webview, so we don't echo it back.
    /** @type {string | null} */
    let pendingEcho = null;

    const sendDocument = () =>
      webview.postMessage({ type: 'update', text: document.getText() });

    const changeSub = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() !== document.uri.toString() || e.contentChanges.length === 0) return;
      if (pendingEcho !== null && document.getText() === pendingEcho) {
        pendingEcho = null;
        return;
      }
      // External change: undo/redo, text editor in another tab, git checkout, etc.
      sendDocument();
    });
    panel.onDidDispose(() => changeSub.dispose());

    // Process webview messages strictly in order: an edit must land before a following undo/save.
    let queue = Promise.resolve();
    const enqueue = (/** @type {() => Thenable<unknown>} */ fn) => {
      queue = queue.then(fn).then(undefined, (err) => {
        console.error(err);
        vscode.window.showErrorMessage(`Markdown WYSIWYG: ${err.message || err}`);
      });
    };

    webview.onDidReceiveMessage((msg) => {
      switch (msg.type) {
        case 'ready':
          sendDocument();
          break;
        case 'edit':
          enqueue(async () => {
            if (msg.text === document.getText()) return;
            pendingEcho = msg.text;
            const edit = new vscode.WorkspaceEdit();
            edit.replace(
              document.uri,
              new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)),
              msg.text
            );
            const ok = await vscode.workspace.applyEdit(edit);
            if (!ok) pendingEcho = null;
          });
          break;
        case 'undo':
        case 'redo':
          enqueue(() => vscode.commands.executeCommand(msg.type));
          break;
        case 'save':
          enqueue(() => document.save());
          break;
      }
    });
  }

  /**
   * @param {vscode.Webview} webview
   * @param {vscode.Uri} mediaRoot
   * @param {vscode.Uri} docDir
   */
  getHtml(webview, mediaRoot, docDir) {
    const uri = (/** @type {string[]} */ ...p) => webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, ...p));
    const nonce = [...Array(32)].map(() => Math.floor(Math.random() * 36).toString(36)).join('');
    const csp = webview.cspSource;
    const base = webview.asWebviewUri(docDir).toString().replace(/\/?$/, '/');

    return /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy"
  content="default-src 'none'; img-src ${csp} https: data:; style-src ${csp} 'unsafe-inline'; font-src ${csp}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="${base}">
<link rel="stylesheet" href="${uri('vendor', 'toastui-editor.min.css')}">
<link rel="stylesheet" href="${uri('vendor', 'toastui-editor-dark.min.css')}">
<link rel="stylesheet" href="${uri('webview.css')}">
</head>
<body>
<div id="editor"></div>
<script nonce="${nonce}" src="${uri('vendor', 'toastui-editor-all.min.js')}"></script>
<script nonce="${nonce}" src="${uri('webview.js')}"></script>
</body>
</html>`;
  }
}

/** Resolve the target .md file from a menu click, the active text editor, or the active tab. */
function targetUri(/** @type {vscode.Uri | undefined} */ arg) {
  if (arg instanceof vscode.Uri) return arg;
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  if (input && typeof input === 'object' && 'uri' in input && input.uri instanceof vscode.Uri) return input.uri;
  return vscode.window.activeTextEditor?.document.uri;
}

/** @param {vscode.Uri | undefined} arg */
function openWysiwyg(arg) {
  const uri = targetUri(arg);
  if (uri) return vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE);
  vscode.window.showWarningMessage('Open a Markdown file first.');
}

/** @param {vscode.ExtensionContext} context */
function activate(context) {
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, new MarkdownWysiwygProvider(context), {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false,
    }),
    vscode.commands.registerCommand('markdownWysiwyg.open', openWysiwyg),
    // Same action with a short title and no icon, so the editor title bar shows the text "WYSIWYG".
    vscode.commands.registerCommand('markdownWysiwyg.openFromTitle', openWysiwyg),
    vscode.commands.registerCommand('markdownWysiwyg.openSource', (arg) => {
      const uri = targetUri(arg);
      if (uri) return vscode.commands.executeCommand('vscode.openWith', uri, 'default');
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
