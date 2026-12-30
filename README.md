# vs-code-markdown-wysiwyg

Edit Markdown files in a WYSIWYG editor inside VS Code or Cursor.

## Install

Get the repo:

```sh
git clone git@github.com:BavoJanss/vs-code-markdown-wysiwyg.git
cd vs-code-markdown-wysiwyg
```

Then install the prebuilt package, `vscode-extension/markdown-wysiwyg-0.1.0.vsix`, in one of these ways.

**From the editor** (also works if you have no `code` or `cursor` command, e.g. with the Cursor AppImage):

1. Open the command palette (`Ctrl+Shift+P`, or `Cmd+Shift+P` on macOS).
2. Run **Extensions: Install from VSIX...** and select the `.vsix` file.

**From the terminal:**

```sh
# VS Code
code --install-extension vscode-extension/markdown-wysiwyg-0.1.0.vsix

# Cursor
cursor --install-extension vscode-extension/markdown-wysiwyg-0.1.0.vsix
```

**Cursor AppImage (Linux):** the AppImage doesn't add a `cursor` command, so you get `cursor: command not found`. Install
from the editor as described above, or use the command inside the running AppImage. Keep Cursor open and run:

```sh
"$(ls -d /tmp/.mount_[Cc]ursor*/usr/share/cursor/bin/cursor | head -1)" --install-extension vscode-extension/markdown-wysiwyg-0.1.0.vsix
```

If the **WYSIWYG** button doesn't show up on Markdown files, run **Developer: Reload Window** from the command palette.

## Usage

Open a `.md` file and click **WYSIWYG** in the editor title bar. See the
[extension README](vscode-extension/README.md) for more, including how to make it the default editor.

## Development

Enable the pre-commit hook once per clone (needs Node.js 22 or newer):

```sh
git config core.hooksPath .githooks
```

When a commit changes files in `vscode-extension/`, the hook rebuilds the `.vsix` and adds it to the commit. If the
build fails, the commit is stopped.

## License

[MIT](LICENSE). The bundled [Toast UI Editor](https://github.com/nhn/tui.editor) (© NHN Cloud) is also MIT licensed. It includes
[DOMPurify](https://github.com/cure53/DOMPurify) (© Cure53 and contributors), licensed under Apache 2.0 and MPL 2.0.
