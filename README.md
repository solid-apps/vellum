# Vellum

A minimal Solid document editor. Write Markdown. Save to your pod. That's it.

- ~300 LOC of vanilla JS — no build step.
- [Milkdown / Crepe](https://milkdown.dev/) for WYSIWYG Markdown editing.
- [xlogin](https://github.com/melvincarvalho/xlogin) for Solid / Nostr authentication.
- [solid-oidc](https://github.com/JavaScriptSolidServer/solid-oidc) for DPoP-bound Solid OIDC.

## Run

Open `index.html` from any HTTP server. There is no build step.

For local development against a Solid pod, serve the directory from the same origin as your pod (the app writes to `${origin}/solidoc/documents/`).

## License

[AGPL-3.0](LICENSE).
