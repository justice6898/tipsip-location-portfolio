# Authority before tools, identity before display

The historical gateway returns immediately on a denied authorization decision. Other validation and dispatch are omitted.

**toolGateway.ts, lines 231–232**

```ts
    const authorization = authorizeAiTool(definition, input.context);
    if (authorization.state === "denied") return deniedResult(authorization);
```

On the mobile side, an event that names a run must belong to the active run. An approval must also match its conversation when the caller supplied one. The checks occur before the handler receives the event.

**PlannerTransport.ts, lines 568–573**

```ts
      if ("runId" in event && event.runId !== runId) throw new PlannerError("MALFORMED_STREAM");
      if (event.type === "approval.required" && (event.approval.runId !== runId
        || (conversationId !== undefined && event.approval.conversationId !== conversationId))) {
        throw new PlannerError("MALFORMED_STREAM");
      }
      handlers.onEvent(event);
```

Both blocks are static excerpts. The executable [ranker](../source/server/src/routing/fairness.ts) consumes normalized synthetic durations independently of this stream.
