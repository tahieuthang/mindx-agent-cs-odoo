# allocation-cli

CLI for MindX CRM payment allocation via GraphQL. For a lead, it loads all payments, resets every payment’s line-item allocations to zero, then reapplies amounts (with cumulative logic across payments). Cancelled or denied payments are forced to zero allocation.

Lookup by phone uses **CRM v2** only (`Lead_getList`); allocation itself supports **v1** and **v2** (`--crm-version`).

## Setup

```bash
pnpm install
```

## Usage

From the workspace root:

```bash
pnpm allocation <command> [options]
```

From this package directory:

```bash
pnpm v2-all <command> [options]
```

## Commands

| Command | Description |
|--------|-------------|
| `lead` | Allocate using a known CRM **lead ID** |
| `phone` | Resolve **lead ID** from a phone number (v2), then run the same allocation flow |

### `lead` — allocate by lead ID

```bash
pnpm allocation lead --lead-id "<LEAD_ID>"
```

### `phone` — resolve lead, then allocate

```bash
pnpm allocation phone --phone "<PHONE>"
```

### Shared options (both commands)

| Option | Required | Description |
|--------|----------|-------------|
| `--crm-token <token>` | No | Bearer token (default: `CRM_TOKEN` in `.env`) |
| `--crm-version <v>` | No | `v1` or `v2` (default: `v2`). Phone lookup is always v2. |
| `--dry-run` | No | Print API payloads only; no mutations |

### Examples

```bash
pnpm allocation lead --lead-id "LEAD-ID"

pnpm allocation phone --phone "0901234567"

pnpm allocation lead --lead-id "LEAD-ID" --crm-version v1 --dry-run
```

Environment variables are loaded from the workspace root `.env` (via `dotenv` in `allocation.ts`). Optional: `REQUEST_TIMEOUT_MS` (default `30000`).

## Package layout

| Path | Role |
|------|------|
| `src/index.ts` | CLI entry — registers subcommands |
| `src/commands/` | Commander subcommands (`lead`, `phone`) and shared option helpers |
| `src/lib/allocation.ts` | GraphQL clients, allocation math, mutations (importable by other packages) |
| `src/lib/getLeadId.ts` | Resolve lead id by phone (v2) |
| `src/lib/runAllocationForLead.ts` | Orchestrates reset + update phases for one lead |

## Build

The published binary points at `dist/`. To compile:

```bash
pnpm --filter allocation-cli build
```

Other packages (e.g. `odoo-auto-cli`) may import `allocation-cli/dist/lib/*.js` after a build.
