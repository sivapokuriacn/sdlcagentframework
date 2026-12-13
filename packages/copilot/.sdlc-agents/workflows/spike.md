# spike

Answer one time-boxed question with options and evidence, and end in a recommendation. Writes no production code.

For: new or existing code. Slug: `<spike>`, used in every file name. Command: `/sdlc-spike <spike> <goal>`.

## Use it when

You need an answer to one question, with evidence, before deciding what to build. No production code is written.

## Before you start

- The question, written as one sentence.
- A time box, for example two days.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Triage a new request | your question | a restated outcome in the reply | only if the goal is unclear |
| 2 | architect | Compare options for a spike | your question; the code and documents it relates to | docs/design/<spike>.md |  |

## Done when

- docs/design/<spike>.md gives the options, the evidence, and a recommendation or 'needs more time'.
- Nothing was added to production code.

## Example

`/sdlc-spike kafka-vs-outbox Should order events use Kafka directly or the outbox pattern?`
