# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added
- `.gitignore` — comprehensive Node.js gitignore covering dependencies, env files, OS files, editor artifacts, and build outputs.
- `LICENSE` — MIT license in Devendra Rawat's name (2026).
- `CHANGELOG.md` — this file.
- `docs/` directory with the PR-FAQ document relocated from the project root.

### Changed
- **README.md** — rewritten as a portfolio-quality showcase: project overview, features, Mermaid architecture diagram, tech stack, project structure, setup guide with env-var table, full API endpoints table, sample xAPI statement, training activities table, privacy/GDPR documentation, roadmap, and license/author info.
- `package.json` — author updated from "LearnSphere" to "Devendra Rawat"; license updated from "ISC" to "MIT".

### Removed
- `node_modules/` — removed from git tracking (~1,240 files that should never have been committed).
- `.env` — removed from git tracking (secrets file; `.env.example` remains as the template).
- `task.md` — internal implementation checklist (scratch file).
- `scratchpad_w2edo7bp.md` — internal verification notes (scratch file).
- `Wearable_PR-FAQ.docx` — binary document superseded by the markdown version now in `docs/`.
