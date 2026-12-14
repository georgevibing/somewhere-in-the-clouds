# 1. Record architecture decisions

Date: 2026-12-14
Status: Accepted

## Context

Somewhere in the Clouds is built by a small team and several AI agents working in parallel. Decisions about
structure, dependencies and engine features have to survive the session that made them, or the
next agent will undo them.

## Decision

Every decision that changes the architecture, adds a runtime dependency, or picks between
engine features with lasting cost is recorded here as a numbered ADR (`docs/adr/NNNN-title.md`,
from `TEMPLATE.md`) before or with the change. Accepted ADRs are never edited; a later ADR
supersedes them and both link to each other. `AGENTS.md` routes architecture questions here.

The baseline architecture (composition root, core / features / boot layers, typed event bus,
input actions, fixed-step simulation, data-driven sections in a registry with a dev warp menu,
deterministic capture) is described in `docs/architecture.md` and accepted with this record.

## Consequences

Agents read `docs/adr/` before structural work and cite the ADR in their commit. Reviews can
ask "which ADR allows this?" and get an answer.
