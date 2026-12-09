---
name: prisma-change
description: Use when changing backend/prisma/schema.prisma, creating or editing a migration, adding indexes, or writing raw SQL against PostgreSQL/pgvector.
---

# Prisma change

## Schema conventions
- Models PascalCase singular (`DocumentChunk`). Fields camelCase. Enums PascalCase with UPPER_CASE values.
- IDs: `String @id @default(uuid())`. Every model has `createdAt DateTime @default(now())`; mutable models also have `updatedAt @updatedAt`.
- Every foreign key has an explicit relation and `onDelete` (usually `Cascade` for repository-owned data).
- Add `@@index` for every column used in `where` or a join (especially `repositoryId`, `userId`).
- Use `@@unique` to enforce business rules (`githubId @unique`, `[repositoryId, sourceRef, chunkIndex]`) instead of check-then-insert in code.
- `Json` fields hold denormalized snapshots only (GitHub metadata). Document their shape with a TypeScript type in `src/<feature>/types.ts`.
- Encrypted columns end in `Enc` (`githubTokenEnc`) and must never be mapped into response DTOs.

## Migration workflow
1. Edit `schema.prisma`.
2. `npx prisma migrate dev --name <verb_noun>` (e.g., `add_repository_summary`).
3. Open the generated SQL and review it. Look for column drops, type changes and `NOT NULL` on existing tables.
   For destructive changes, add a data-preserving step or ask first.
4. If the change touches vectors or needs SQL Prisma can't express, edit the migration SQL by hand **before** applying
   it elsewhere (for example, the HNSW index).
5. `npx prisma generate`, then update affected DTOs and mappers. (There is no demo seed script: no mock data, per the root `CLAUDE.md` testing policy.)
6. **Never edit a migration that has already been applied.** Create a new one.

## pgvector rules
- Column: `embedding Unsupported("vector(768)")?`. The dimension must equal `EMBEDDING_DIMS`.
  Changing it means a migration **and** a full re-index (see the `rag-change` skill).
- Index: `CREATE INDEX ... USING hnsw (embedding vector_cosine_ops);` in a hand-edited migration.
- Read and write vectors only with `$queryRaw` / `$executeRaw` tagged templates. Pass the vector as a parameter
  serialized `'[0.1,0.2,...]'` and cast with `::vector`. Never use `$queryRawUnsafe` with user input.
- Raw SQL lives in a repository-style class (`src/ai/chunk.repository.ts`), not scattered across services.

## Done means
- The migration applies cleanly on a fresh database, and on the test database (`DATABASE_URL_TEST`).
- Tests pass. DTOs/mappers updated. If a response shape changed, run `api-contract-sync`.
