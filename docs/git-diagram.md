# Git Diagram: jain_time_table

Snapshot taken from the repository as cloned on 2026-12-27.

## 1. Branch and commit graph

```mermaid
gitGraph
   commit id: "3972cb4 Add files via upload" tag: "main = origin/main"
   branch claude/hopeful-wright-davbll
   checkout claude/hopeful-wright-davbll
```

The history holds a single commit (`3972cb4`, "Add files via upload", 7 Oct 2026, 12 files, 4,113 insertions). Both `main` and `claude/hopeful-wright-davbll` (local and remote) point at that commit, so the branches have not diverged.

## 2. Contents of the commit

```mermaid
flowchart TD
    C["Commit 3972cb4<br/>Add files via upload"]
    C --> D["Documentation<br/>README.md"]
    C --> P["Package management<br/>package.json, package-lock.json"]
    C --> B["Build and tooling<br/>vite.config.ts, index.html, .gitignore"]
    C --> T["TypeScript config<br/>tsconfig.json, tsconfig.app.json, tsconfig.node.json"]
    C --> Q["Quality and testing<br/>eslint.config.js, vitest.config.ts, playwright.config.ts"]
```

## 3. Declared project structure versus what is committed

```mermaid
flowchart LR
    subgraph Committed
        A1[Config files]
        A2[README.md]
        A3[index.html]
    end
    subgraph "Described in README but not committed"
        M1["src/ (domain, data, store, components, pages)"]
        M2["e2e/ (Playwright tests)"]
        M3["scripts/ (prerender, screenshots, icons, lighthouse)"]
        M4["public/ (manifest, icons, _redirects, _headers)"]
        M5["docs/ (screenshots, lighthouse)"]
    end
    A3 -. "loads /src/main.tsx" .-> M1
```
