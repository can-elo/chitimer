# Contributing to ChiTimer

Thank you for your interest in contributing to ChiTimer!

## Development Setup

1. Ensure you have **Node.js 22+** installed.
2. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
3. Run the verification checks before opening a pull request:
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```

## Architecture Guidelines

- **`src/domain/`**: Pure TypeScript business logic (timer state machine, WCA statistics, formatting, events). Keep this layer free of React and browser DOM APIs so it remains fast and easy to unit test with Vitest.
- **`src/infrastructure/`**: Browser and external adapters (`DexieRepository`, `ScrambleQueue`, Web Audio, input sources). Code against interfaces so cloud sync and hardware adapters plug in cleanly.
- **`src/components/`**: Accessible, keyboard-first UI built on Radix UI primitives and semantic CSS variables. Maintain `tabular-nums` on all timing readouts and tables.
