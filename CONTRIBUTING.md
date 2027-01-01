# Contributing to Headquarter

Thanks for your interest in improving **Headquarter**!

## Everyone is welcome

Contributions are open to everyone — first-time contributors included. You do not need to ask for permission or be a collaborator to contribute. Bug fixes, features, documentation, translations, and ideas are all welcome.

All changes go through a pull request. A maintainer will review every pull request and approve it before it is merged, so nothing lands on `main` without review.

## Ways to contribute

- **Report a bug** — open an issue describing what happened, what you expected, and steps to reproduce it.
- **Suggest a feature** — open an issue describing the problem and your proposed solution.
- **Fix or build something** — open a pull request (see below). For large changes, please open an issue first so we can agree on the approach before you invest time in code.
- **Improve the docs** — corrections and clarifications are always welcome.

## Development Setup

- **Node.js 22+** and `npm`
- **Rust 1.85+** (`rustup`)
- **Platform toolchains** (optional, depending on what you build):
  - Windows: Visual Studio C++ Build Tools + WebView2
  - Android: JDK 17 + Android SDK/NDK + `aarch64-linux-android` Rust target
  - macOS / iOS: Xcode + `xcodegen`

```bash
npm ci
npm run build
```

## Submitting a pull request

1. **Fork** this repository to your own GitHub account.
2. Create a feature branch from `main` in your fork (e.g. `fix/android-icon` or `feat/new-setting`).
3. Make your change. Keep commits focused and clear, and keep the pull request scoped to one change.
4. Verify that `npm run build` passes cleanly (and any platform build you touched).
5. **Open a pull request** from your fork against the `main` branch of this repository. Describe what you changed, why, and how you tested it. Link any related issue (e.g. `Closes #12`).

## Review and approval

- Every pull request is reviewed by a maintainer before merging.
- The maintainer may approve it as-is, leave comments, or request changes. Please respond to feedback by pushing follow-up commits to the same branch — the pull request updates automatically.
- Once the pull request is **approved** and checks pass, a maintainer will merge it. Contributors do not need write access; approval and merging are handled by the maintainers.
- If a pull request is not a fit for the project, we will explain why and close it politely.
- Please be patient — reviews are done by volunteers and may take a few days.

## Guidelines

- Match the existing code style of the files you touch.
- Do not commit secrets, API keys, tokens, or personal data.
- For security issues, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Be respectful and constructive in issues, pull requests, and reviews.

Thank you for helping make Headquarter better!
