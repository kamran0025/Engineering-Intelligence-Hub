---
name: rag-change
description: Use when changing the ingestion pipeline, file selection, chunking, embedding model or dimensions, vector search, retrieval thresholds, the assistant's prompt, or the chat model.
---

# RAG change

## Fixed invariants
- Embedding model and dimensions come from config (`EMBEDDING_MODEL`, `EMBEDDING_DIMS=768`) and must equal the
  `vector(768)` column. Changing them requires a migration **and** a full re-index of every repository.
- Documents are embedded with task type `RETRIEVAL_DOCUMENT`, queries with `RETRIEVAL_QUERY`. Vectors are L2-normalized.
- Every chunk stores `projectId`, `repositoryId`, `sourceType`, `sourceRef`, `sourceUrl`, `contentHash`.
- Retrieval filters by `projectId` inside SQL (see `access-control-check`).
- Each chunk's text is prefixed with its context (`repo / path / heading` or `repo / path#L10-L120`).
- AI calls go through `EmbeddingService` / `ChatService` only. No direct provider SDK calls elsewhere.

## Before you change anything
1. Run the eval: `npm run eval` (uses `docs/eval/questions.json`) and save the baseline numbers
   (hit-rate@8, plus answer-has-citation rate).

## Making the change
- **Chunking/file selection:** bump `CHUNKER_VERSION` in `src/ingestion/chunker.ts`. The hash includes the version,
  so the next sync re-embeds affected sources.
- **Embedding model/dims:** new migration, update config, re-index all repos (`npm run reindex:all`), document it with the `adr` skill.
- **Prompt:** prompts live in `src/ai/prompts/` as versioned constants (`ASSISTANT_SYSTEM_PROMPT_V2`). Never inline them in services.
  Keep the rules: answer only from context, cite `[n]`, say when the answer isn't found, never invent files/APIs.
- **Retrieval params** (top-k, score threshold): change config values, not hardcoded numbers.

## After the change
1. Re-sync or re-index the test repos.
2. Run `npm run eval` again and compare with the baseline in your final message (table: metric, before, after).
3. Don't ship a regression in hit-rate without an explicit reason recorded in an ADR.
4. Check token usage per question didn't jump unexpectedly (prompt size).
5. Re-run the cross-project leakage live test (`npm run test:live`).
