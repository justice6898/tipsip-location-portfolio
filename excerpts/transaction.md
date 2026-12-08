# Who owns the ACK?

A capture can be reclaimed while the first sender is still waiting for a reply. The historical SQLite adapter gives the new claim its own token. The following noncontiguous lines are verbatim. They are source excerpts, not a runnable adapter.

**sqliteLocationOutboxStorage.ts, lines 61–65**

```ts
const ownedClaim = `state = 'inflight' AND EXISTS (
  SELECT 1 FROM location_outbox_delivery_claim AS c
  WHERE c.account_identity = pending_location_capture.account_identity
    AND c.capture_identity = pending_location_capture.capture_identity AND c.claim_token = ?
)`;
```

Each claim receives a freshly generated token.

**sqliteLocationOutboxStorage.ts, lines 484–485**

```ts
        const claim = this.database.getFirstSync<{ token: string }>("SELECT lower(hex(randomblob(16))) AS token");
        if (!claim) throw new Error("location_outbox_claim_unavailable");
```

Inside the acknowledgement transaction the adapter checks the account epoch before inserting the acknowledged shadow. The rest of the insert is omitted.

**sqliteLocationOutboxStorage.ts, lines 532–535**

```ts
    this.database.withTransactionSync(() => {
      if (!this.permitsCapture(accountIdentity, expectedEpoch)) return;
      this.database.runSync(
        `INSERT OR REPLACE INTO acknowledged_location_capture_shadow(
```

The deletion in that same transaction checks the claim again. A stale sender cannot delete a row held by the new claim. Bindings and the remainder of the transaction are omitted.

**sqliteLocationOutboxStorage.ts, lines 546–548**

```ts
      deleted = this.database.runSync(
        `DELETE FROM pending_location_capture
         WHERE account_identity = ? AND ${ownedClaim} AND capture_identity IN (${placeholders(identities.length)})`,
```

The historical rollback test injects failure during local cleanup. See the [delivery case](../notes/cases.md) for what the test exercised.
