# e-commerce-platform

Product catalog with a category tree, inherited typed attributes, dictionaries and bulk editing.

## Quick start

Requirements: Docker with Compose v2.

```bash
docker compose up -d --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8080/api
- Database: localhost:5433

On the first start the backend fills an empty database with sample data (about 500 categories, 300 attributes, 200k products). This takes a minute or two; the API is available when it is done.

For development, run only the database with `docker compose up -d db`, then start the backend (`cd backend && ./mvnw spring-boot:run`) and the frontend (`cd frontend && npm install && npm run dev`) locally.

### Configuration

All variables have defaults, so `.env` is optional. Copy `.env.example` to `.env` to override them.

| Variable | Default | Purpose |
|---|---|---|
| `POSTGRES_DB` | `catalog` | Database name |
| `POSTGRES_USER` | `catalog` | Database user |
| `POSTGRES_PASSWORD` | `catalog` | Database password |
| `POSTGRES_PORT` | `5433` | Host port for Postgres (not 5432, to avoid clashing with a local instance) |
| `BACKEND_PORT` | `8080` | Host port for the backend |
| `FRONTEND_PORT` | `3000` | Host port for the frontend |

## Tech stack

| Layer | Choice |
|---|---|
| Backend | Java 21, Spring Boot, Maven, plain SQL via JdbcClient |
| Database | PostgreSQL 17, Flyway migrations |
| Frontend | React, TypeScript, Vite, Mantine |
| Frontend data | React Router (state in the URL), TanStack Query, Mantine form |
| i18n | react-i18next (Polish UI) |
| Tests | JUnit and Testcontainers, Vitest and Testing Library |

## Domain rules

- Category tree with attributes inherited from parent categories. An attribute belongs to one category and applies to it and all its subcategories.
- Attribute types: text, number, boolean, dictionary. Attributes can be required and multi-valued.
- Dictionaries: per attribute, unique ignoring case and whitespace, new values can be added from the product form.
- EAN is unique (8 or 13 digits).
- Product status: draft or active. An active product always has all required attributes. The backend enforces this on every write path, including bulk operations.
- **Changing a product's category.** The attributes of the new category are inherited from its ancestors, so some attributes may not exist there any more.
  - The form shows which filled attributes will be removed and asks for confirmation at the moment the category is changed. Cancelling keeps the old category and all values.
  - Values of attributes that exist in both categories (the same inherited ancestor) are kept.
  - The values of removed attributes are deleted when the product is saved. The backend rejects a save that contains a value for an attribute the category does not have (`NOT_IN_CATEGORY`), so such values can never be stored by mistake.
  - An active product must have the required attributes of the *new* category, so it cannot be saved until they are filled (or it is switched to draft).
  - Alternatives considered: keeping hidden values of the old category (stale data that would come back after a change back), deleting silently (data loss without a warning), forbidding the change (users would have to recreate products).

## Architecture

```
frontend (React)  ->  /api  ->  Spring Boot  ->  PostgreSQL
                                   |
                                   +-- single background worker for bulk operations
```

Backend packages: `category`, `attribute`, `product`, `bulk`, `common`, `dataloader` (sample data). Controllers are thin; the rules live in services; SQL is plain and lives in repositories.

## Key decisions

- **Plain SQL with JdbcClient instead of an ORM.** The queries (recursive category tree, filters, set-based bulk updates) are easier to read, tune and explain in SQL than through JPA.
- **Contract first.** `docs/openapi.yaml` is the contract. Frontend types are generated from it (`cd frontend && npm run generate:api`); backend DTOs are written by hand to match.
- **Values in one table** (`product_value`, one row per value, typed columns, a check that exactly one is filled). It handles all four types and multi-valued attributes without JSON or per-type tables.
- **List state lives in the URL** (page, size, sort, search, filters). Reload, back button and shared links work. Opening a product and coming back returns to the same list.
- **Server-side everything on the list.** Filtering, sorting and paging happen in the database, never in the browser.

## API

The full contract is in [`docs/openapi.yaml`](docs/openapi.yaml). Main endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /categories` | The whole category tree |
| `GET /categories/{id}/attributes` | Attributes of a category, including inherited ones |
| `GET /attributes`, `GET/POST /attributes/{id}/dictionary` | Attributes, searching and adding dictionary values |
| `GET /products` | List with search, category, status, dictionary filters, sort and paging |
| `POST /products`, `GET/PUT /products/{id}` | Create, read, update (update needs the `version`) |
| `POST /bulk-operations`, `GET /bulk-operations/{id}`, `GET /bulk-operations/{id}/issues` | Start an operation, read progress, read skipped products |

Errors have a `code` and a `message`. Validation errors per attribute carry the attribute id and a reason. Used status codes: 400 invalid request, 404 not found, 409 EAN taken or version conflict, 422 active product without required attributes.

## Data and performance

- Target volume: 200k products, about 500 categories, about 300 attributes.
- The category filter includes subcategories (a recursive query over the tree).
- Search on product names and dictionary labels has `pg_trgm` GIN indexes for "contains" matching.
- Indexes also cover the category filter, name and update-time sorting, and "all products with dictionary value X".
- Dictionary values are loaded by search with a limit (one dictionary has 50k values in the sample data), never all at once.
- Measured with `EXPLAIN (ANALYZE, BUFFERS)` on the 200k sample data (local Postgres, first run with a cold cache):
  - search `Leather` + status `ACTIVE`, first 20 rows: 42 ms (index on name and id, rows filtered on the way)
  - count of one category with 136 subcategories (about 55k products): 18 ms (index-only scan on `category_id`)
  - filter by one dictionary value (about 1.4k products), first 20 rows: 41 ms (bitmap index scan on `product_value_dictionary`)
- The list is paged with `limit/offset`. Deep pages get slower; for a back-office list this is acceptable (see Simplifications).

## Bulk operations

Change one attribute for many products, never the status. Select products by ticking rows, or use the header checkbox to select **all products matching the current filters** and untick the ones you want to leave out.

- **Two ways to name the target.** `IDS` sends the selected ids (up to 10,000). `FILTER` sends the filter and the unticked ids; the backend selects the products itself, so "all 40,000 matching" does not mean sending 40,000 ids through the browser.
- **Asynchronous.** `POST /bulk-operations` returns `202` with an id at once. The work runs in the background in batches of 500 in id order. The frontend polls `GET /bulk-operations/{id}`.
- **Each batch is its own transaction.** Progress is visible while it runs, locks are short, and a failed batch is recorded (reason `FAILED`) without undoing the rest. The operation is therefore **not atomic**: after a failure part of the products are already changed, and the counters show how many.
- **Skipped products.** A product is skipped, with a reason, when the attribute does not apply to its category (`ATTRIBUTE_NOT_APPLICABLE`), or when the change would clear a required attribute of an active product (`REQUIRED_ATTRIBUTE_MISSING`). The value itself is validated when the operation is started, so an invalid value returns `400` and nothing starts (`INVALID_VALUE` exists in the contract but is not used by the backend).
- **Status is never touched.** Updated products get a new `version` and `updated_at`.
- **Results in the UI.** After starting, the modal closes and a banner with a progress bar appears above the table, so you can keep working. When it finishes it shows the numbers and links to the normal product list filtered to the products skipped in that operation (optionally by reason). There you can open a product, fix it and come back to the same list. In this filtered view only individual rows can be selected (not "select all").
- **Retention.** Finished operations are deleted after 7 days by a nightly job, with their values and skipped lists. The ids of the target products are deleted as soon as the operation finishes. A link to an operation that has expired shows "results expired".

## Concurrency and conflicts

- **Editing a product** uses optimistic locking: `PUT` must send the `version` it read, the `UPDATE` is conditional on it, and a changed row returns `409 VERSION_CONFLICT`. The form tells the user and does not overwrite anything.
- **Bulk operation vs. an open form.** A bulk update increases the product's `version`, so a form that was opened before it gets `409` on save instead of silently overwriting the bulk result.
- **Bulk operation vs. a save at the same moment.** A batch locks its products (`SELECT ... FOR UPDATE`) before it reads their status and writes values. A save of one of them waits for the batch and then gets the version conflict; a batch never overwrites a value saved in between, and never clears a required value of a product that just became active.
- **Two bulk operations** run one after another (single worker), so they never touch the same products at the same time.
- **EAN** uniqueness is a database constraint, and the duplicate is reported as `409`.

## Frontend

- Mantine components, Polish UI texts in `src/i18n/locales/pl`.
- Structure by feature: `features/products/{list,edit,create,form,bulk,hooks}`, API calls in `src/api`.
- The product form is built from the attributes of the selected category: a field per attribute type, required marked, multi-valued attributes accept several values, dictionary fields search on the server and can add a new value.
- Server data goes through TanStack Query. Selection state for bulk changes is local to the list page and is reset when the filters change.

## Testing

```bash
cd backend && ./mvnw test      # needs Docker (Testcontainers starts Postgres)
cd frontend && npm test        # Vitest
```

- Backend: integration tests against a real PostgreSQL (Testcontainers), not mocks, because the rules depend on SQL (constraints, locking, recursive queries).
  - Products (`ProductServiceTests`): create with inherited attribute values, duplicate EAN, active product without required attributes (a draft is allowed), a value of an attribute the category does not have, version conflict on update, and the values dropped when the category changes.
  - Bulk operations (`BulkOperationTests`): set a value and skip products where the attribute does not apply, do not clear a required value of an active product, filter with unticked ids, reject an invalid value.
- Frontend: the product form rules, the edit flow (category change with confirmation, dictionary value, save, EAN taken, version conflict), and the list.
- I kept the tests to the rules where a regression would be expensive, not one test per class. Not covered: the HTTP layer (controllers and error mapping), the list query with all its filter combinations, and the sample data loader.

## Assumptions

- Categories and attributes are created by the data generator and are not edited in the app.
- Prices, stock, images and similar fields are out of scope; a product has a name, EAN, category, status and attribute values.
- One user at a time per product is the normal case; concurrent edits are detected, not merged.
- The UI is in Polish only.

## Simplifications

- **One background worker.** Bulk operations are queued in memory and run one at a time. If the application restarts, operations that were queued or running are marked `FAILED` on startup. Running several instances would need a database-backed queue (`FOR UPDATE SKIP LOCKED`), and the startup rule would have to change.
- **Limits.** At most 10,000 ids per request, and at most 10,000 unticked ids with "select all matching".
- **`limit/offset` paging** instead of keyset paging.
- No authentication or authorization, no rate limiting.
- Bulk operations change one attribute at a time and cannot undo a finished operation.
- The progress banners are kept in the browser session (they disappear when the tab is closed); the operation itself and its results stay on the server for 7 days.

## What I would do next

- Backend tests for the product endpoints (create/update validation, `409`, `422`) and the category change rules.
- Keyset paging for the list, and measured query plans on the full sample data.
- A database-backed queue for bulk operations, with retry of failed batches and a way to cancel.
- Bulk change of several attributes at once, and an undo based on the stored previous values.
- Accessibility pass on the table and modals.

## Working with AI

I used Claude (Anthropic) as a planning and review partner. For every larger piece I asked for a plan first (what changes in which file, and why), discussed it, and only then agreed on the steps. The design decisions are mine: the category change rule, "select all matching" with unticked rows, results shown as the filtered product list, the 7-day retention. Claude challenged them and pointed out alternatives and risks, and I decided.

Once a step was agreed, I delegated the mechanical work: generating the API types from the contract, writing tests, translating texts, and repeated changes across files. I reviewed every diff before committing. Near the end I asked for a review of the whole bulk feature, which found a race between a batch and a user saving a product, a polling loop and a stale selection; these were fixed before submission.

What I had to change after the first AI version, because it did not fit how the product should work:

- **Row selection.** The first version selected only the visible page, and the panel and modal said "20 selected" when the filter matched thousands. I changed it so the header checkbox selects all matching products by default, with the real count. Then I noticed single rows could not be unticked in that mode, so I asked for "unticked ids" next to the filter.
- **Product form.** The category change was first handled when saving. I moved it to the moment of changing the category: the form shows which filled attributes will be removed, and cancelling changes nothing. I also removed tests and comments that did not add value.
- **Bulk operations in the UI.** The first version showed a modal with progress and a table of skipped products, which blocked the user until the end and duplicated the product list. I replaced it with progress banners above the table, so work can continue, and with a link to the normal product list filtered to the skipped products, where they can be opened and fixed. While doing this I also changed the storage: finished operations are deleted after 7 days instead of growing forever.


## Repository layout

```
backend/    Spring Boot service
frontend/   React app
docs/       API contract (openapi.yaml)
docker-compose.yml
```

## License

MIT, see [LICENSE](LICENSE).
