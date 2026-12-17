<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Card numbers are one global sequence with no board prefix

Every card gets a short, permanent card number such as `#142`, drawn from one sequence shared by all boards and never reused. A per-board prefix like `KAN-142`, as in Jira, was rejected: Kanri lets a card move to another board, and the number must not change when it does. The number exists alongside the card's random internal ID, which stays the storage key; the number is what people and agents use to refer to a card.

## Consequences

- Existing cards are numbered once, in order of board age, then column order, then position, because cards do not record when they were created.
- Imported cards always receive new numbers, so imports cannot collide with existing ones.
