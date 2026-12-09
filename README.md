# TipSip Location

A location journal needs to recover when an upload succeeds but its reply disappears. It also needs to distinguish a long stay from a night with no observations, and stop sharing a result when someone loses access. These cases come from a mobile location-sharing project. TipSip Location is a separate engineering project from ELUVI’s upcoming drink-tracking and group-scheduling app, tipSip.

| Engineering result | Inspect or run |
|---|---|
| SQLite recovery. A new claim token prevents a delayed ACK from deleting a re-claimed row. Historical transaction tests exercised rollback and replay against real in-memory SQLite. | [Claim and ACK excerpts](excerpts/transaction.md) · [Runnable delivery deadline](source/src/features/locationHistory/locationHistoryDeliveryDeadline.ts) |
| Mobility. Median reconciliation was **5.30× faster** on a historical synthetic host workload with 1,000 points and 500 boundaries. The complete output state matched. | [Boundary lookup](excerpts/continuity.ts) · [Ten paired measurements](notes/cases.md) |
| Account and privacy. The session and sharing layers check the current generation before accepting delayed work. A separate place-search helper rejects callbacks from a stale editor. | [Session and sharing excerpts](excerpts/authority.md) · [Runnable editor authority](source/src/services/location/placeSearchRequestAuthority.ts) |
| Planner and routing. The historical gateway checked authorization before dispatch. The mobile stream checked run and conversation identity. The standalone ranker orders normalized route durations. | [Gateway and stream excerpts](excerpts/planner.md) · [Runnable ranker](source/server/src/routing/fairness.ts) |

### Start here

Open [the journal](review/index.html) from a local copy, including its hidden directories. The page needs no install. Choose a day, sharing state or Planner outcome to inspect a prerecorded result made from invented data.

For an example that **recomputes** its result, run the following at the root using independent Node 25.2.0 and Python 3.9.6 on macOS arm64.

```sh
python3 -I -B run-examples.py rank --node "$(command -v node)" --matrix '[[170,40],[160,50]]'
python3 -I -B run-examples.py test --node "$(command -v node)"
```

Rows represent two travelers and columns represent Hazel and Fern. **Invented Fern Cafe** ranks first with trips of **40 and 50 seconds**. Swapping the columns reverses the result. The second command exercises the actual deadline, request authority, boundary lookup and ranking path. [Direct CLI](conventional/core/rank-routes.mjs) · [Tests](tests/examples.mjs)

The complete product codebase remains private to protect proprietary technology and preserve its potential for future product development. This repository showcases selected excerpts from the original implementation, independently executable components, regression tests, and historical performance benchmarks. The journal displays precomputed synthetic results. [Four cases](notes/cases.md) · [Verification and execution limits](notes/verification.md)
