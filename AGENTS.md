# Agent notes

Guidance for anyone (human or AI assistant) working in this repository.

## Framework version may differ from your training data

The installed web framework in this project may be newer than what you know, with
breaking changes to APIs, conventions, and file structure. Do not assume the
behavior you remember. Before writing framework-specific code, read the relevant
guide bundled with the installed package under `node_modules/` (resolved from this
file's directory; in monorepos the package may not be visible from the repo root).
Heed any deprecation notices the tooling prints.

## House rules

- No vendor or AI branding in user-visible copy, commits, comments, or docs.
- No em-dashes in copy or comments. Use commas, semicolons, parentheses, or colons.
- Keep accessibility intact: preserve existing `aria-*` labels, and keep
  interactive elements keyboard usable with a visible focus state.
- Do not touch `.env.local`.
