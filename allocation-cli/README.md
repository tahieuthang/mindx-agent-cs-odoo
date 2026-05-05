# allocation-cli

CLI for updating payment allocations on MindX CRM-V2 via GraphQL. Fetches all payments for a lead and calls the update mutation for each one. Cancelled payments are automatically set to amount 0.

## Setup

```bash
pnpm install
```

## Usage

Run from this directory:

```bash
pnpm allocation [options]
```

Or from the workspace root:

```bash
pnpm allocation [options]
```

## Options

| Option | Required | Description |
|---|---|---|
| `--lead-id <leadId>` | Yes | CRM lead ID to process |
| `--crm-token <token>`| No | Override CRM token (reads from env if omitted) |
| `--crm-version <v>`  | No | `v1` or `v2` (default: `v2`) |
| `--dry-run` | No | Print payloads without calling the API |

## Example

```bash
pnpm allocation --lead-id "LEAD-ID"

# Preview without making changes
pnpm allocation --lead-id "LEAD-ID" --dry-run
```

## Structure

| File / Folder | Description |
|---|---|
| `src/index.ts` | Main CLI entry point — orchestrates the reset and update phases |
| `src/lib/allocation.ts` | Core allocation logic handling API calls for CRM V1 & V2 |
| `src/lib/savePrice.ts` | Helper logic for saving price properties |
