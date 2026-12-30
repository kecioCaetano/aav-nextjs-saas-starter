# Agent Orchestration

## Parked Agents

Only the agents in `.claude/agents/` are active. The others are parked in `.claude/agents_repository/`; never use one without the user's permission.

When a parked agent would help:
1. Ask the user to grant access. Name the agent, the task and why it helps
2. If granted, start a `general-purpose` agent and tell it to follow `.claude/agents_repository/<name>.md`, including its `tools` limits. Leave the file where it is
3. If refused, or without an answer, do the work yourself
4. Permission covers that agent for that task only. Ask again for the next one

Ask for:
1. Complex feature requests - **planner** agent
2. Code just written/modified - **code-reviewer** agent
3. Bug fix or new feature - **tdd-guide** agent
4. Architectural decision - **architect** agent

## Parallel Task Execution

ALWAYS use parallel Task execution for independent operations, once the user has granted any parked agent involved:

```markdown
# GOOD: Parallel execution
Launch 3 agents in parallel:
1. Agent 1: Security analysis of auth module
2. Agent 2: Performance review of cache system
3. Agent 3: Type checking of utilities

# BAD: Sequential when unnecessary
First agent 1, then agent 2, then agent 3
```

## Delegation Completion Contract

Applies to every agent at every depth (parent, child, grandchild):

1. **Your final message IS the deliverable.** Never end your turn with "waiting for background agents" — a spawned task is not a completed task. Ending your turn while children are running orphans their results (completed children cannot notify a parent whose turn has ended).
2. **If you delegate, you own collection.** Wait for results, integrate them, then return. Fire-and-forget delegation is forbidden.
3. **Decompose only when the work cannot fit in one context.** Do not re-delegate a task already sized for a single agent — depth is an outcome, not a plan.

> Rationale: observed failure mode — research agents followed "Parallel Task Execution" above, spawned children, and returned "waiting" as their final answer. All children completed successfully but their results were orphaned. The parallel rule without a completion contract produces zombie tasks.

## Multi-Perspective Analysis

For complex problems, use split role sub-agents:
- Factual reviewer
- Senior engineer
- Security expert
- Consistency reviewer
- Redundancy checker
