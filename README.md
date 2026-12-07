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

For development, run only the database with `docker compose up -d db` and start the backend and frontend locally.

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
| Frontend data | React Router (URL state), TanStack Query and Table, React Hook Form, Zod |
| i18n | react-i18next (PL) |
| Tests | JUnit and Testcontainers, Vitest, Testing Library, MSW |

## Domain rules

- Category tree with attributes inherited from parent categories.
- Attribute types: text, number, boolean, dictionary. Attributes can be required and multi-valued.
- Dictionaries: per attribute, unique ignoring case and whitespace, new values can be added from the product form.
- Product status: draft or active. An active product always has all required attributes. The backend enforces this on every write path.
- TODO: what happens to values when a product's category changes

## Architecture


## Key decisions


## API


## Data and performance

- Target volume: 200k products, about 500 categories, about 300 attributes.


## Bulk operations


## Concurrency and conflicts



## Frontend


## Testing


## Assumptions

## Simplifications

## What I would do next


## Working with AI

## Repository layout

```
backend/    Spring Boot service
frontend/   React app
docs/       API contract and notes
docker-compose.yml
```

## License

MIT, see [LICENSE](LICENSE).
