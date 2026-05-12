# Vellum

A minimal Solid document editor. Write Markdown. Save to your pod. That's it.

- ~300 LOC of vanilla JS — no build step.
- [Milkdown / Crepe](https://milkdown.dev/) for WYSIWYG Markdown editing.
- [xlogin](https://github.com/melvincarvalho/xlogin) for Solid / Nostr authentication.
- [solid-oidc](https://github.com/JavaScriptSolidServer/solid-oidc) for DPoP-bound Solid OIDC.

## Run

Open `index.html` from any HTTP server. There is no build step.

## Where documents live

After login, Vellum reads `pim:storage` from your WebID profile and writes
Markdown files to `<storage>public/documents/`. It's a deliberately generic
path — any other Solid markdown editor that follows the same convention can
read and edit the same files. Vellum filters by `.md` so non-markdown files
in the folder are ignored.

## License

[AGPL-3.0](LICENSE).
