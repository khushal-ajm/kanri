<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# The agent helper checks and copies the files agents attach

Agents attach a file by its path. The helper checks the path, copies the file to `attachments/incoming` in the app data folder, and tells Kanri only a staging ID. Kanri moves the file into place and adds it to the card.

Sending the contents was rejected: the model would have to write them out, which is slow and has corrupted files in other tools. Sending the path to Kanri was rejected: the webview would need to read any file on the computer, and any program that can reach the socket could ask for one.

## Consequences

- The helper no longer only forwards calls, as ADR 0001 describes. It still holds no board logic and never writes `.kanri.dat`.
- The helper runs outside the agent's sandbox, so it accepts files only from the project and temporary folders and refuses likely secrets, judging both the path as given and where its links lead.
- Copying happens before the call, so a large recording doesn't meet the relay's 15-second limit.
- A staged file that is never collected is deleted when Kanri next starts.
