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
| `phone` | Resolve **all lead IDs** for a phone number (v2), then run allocation **once per lead** (sequential). If one lead fails, others still run; exit code is non-zero if any failed. |

### `lead` — allocate by lead ID

```bash
pnpm allocation lead --lead-id "<LEAD_ID>"
```

### `phone` — resolve lead(s), then allocate each

One phone can match **multiple** leads in CRM. This command lists every distinct lead id returned by `Lead_getList`, then runs the same reset + allocate flow **for each id in order**.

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
| `src/lib/getLeadId.ts` | `getLeadIdsByPhone` / `getLeadIdByPhone` (first id only — used by crawl helpers) |
| `src/lib/runAllocationForLead.ts` | Orchestrates reset + update phases for one lead |

## Build

The published binary points at `dist/`. To compile:

```bash
pnpm --filter allocation-cli build
```

Other packages (e.g. `odoo-auto-cli`) may import `allocation-cli/dist/lib/*.js` after a build.
