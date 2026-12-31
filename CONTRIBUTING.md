# Contributing to PXL3D

Thank you for contributing to PXL3D!

## Setup

1. Install Node.js >= 20 and `pnpm`.
2. Run `pnpm install`.
3. Start development server with `pnpm dev`.

## Quality Checks

Before opening a pull request, ensure:

- `pnpm typecheck` passes with zero errors.
- `pnpm test` passes all unit tests.
- `pnpm build` succeeds cleanly.

## Extending Generators

Use `registerGenerator()` from `@pxl3d/engine` to add new particle generation modes. See `examples/custom-generator/index.ts`.
