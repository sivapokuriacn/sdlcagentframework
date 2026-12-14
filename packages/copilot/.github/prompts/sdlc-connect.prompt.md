---
description: "Walk through setting up the MCP connectors for the tracker, knowledge source and host you picked."
agent: devops-engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-connect. DO NOT EDIT. -->

Help me set up the connectors for this project.

Connector (optional): ${input:request:feature slug and a two-line goal}

The one file to edit is sdlc.connectors.json, in the connectors folder inside the guide folder. If the connector above is empty, go through each entry in that file, one at a time, and fill in what is missing. The agent writes only URLs and the NAME of the environment variable that holds each token, never a token. It then runs node connect.mjs from the connectors folder, first as a dry run, to write the MCP config, REST and search scripts, hooks and workflows. It never asks me to paste a secret into this chat and never writes .mcp.json itself. After each server, stop and ask me whether it connected.
