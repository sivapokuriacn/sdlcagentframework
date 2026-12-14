Help me set up the connectors for this project.

Connector (optional): {{args}}

The one file to edit is sdlc.connectors.json, in the connectors folder inside the guide folder. If the connector above is empty, go through each entry in that file, one at a time, and fill in what is missing. The agent writes only URLs and the NAME of the environment variable that holds each token, never a token. It then runs node connect.mjs from the connectors folder, first as a dry run, to write the MCP config, REST and search scripts, hooks and workflows. It never asks me to paste a secret into this chat and never writes .mcp.json itself. After each server, stop and ask me whether it connected.
