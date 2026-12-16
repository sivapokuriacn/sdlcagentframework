Design the screens of this feature.

Feature: {{args}}

If the feature above is empty, ask me for the feature slug first. The agent reads docs/reference/ui-guide.md, docs/specs/<feature>.md and docs/design/<feature>.md if it exists, lists any TBD fields of the UI guide that block the design, and writes docs/design/ui-<feature>.md: the flow, then each screen with a text wireframe, components, states and copy. If the spec is missing, say so and stop.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
