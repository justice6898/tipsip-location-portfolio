# Which session can apply a result?

The session owner checks both account identity and generation. Returning to the same account can still leave an older callback stale.

**BackendContext.tsx, lines 122–123**

```ts
  const isCurrentLocationSession = useCallback((userId: string, epoch: number) =>
    activeUserId.current === userId && generation.current === epoch, []);
```

The sharing effect also checks that it is active and owns the current generation. It rechecks authority after outstanding publications settle. An already dispatched request can still finish.

**SocialLocationPublicationContext.tsx, lines 126–129**

```ts
    const isCurrentAuthority = () =>
      active
      && effectGeneration === effectGenerationRef.current
      && session.userId === accountUserId;
```

These isolated callbacks illustrate ownership. The [place-search authority](../source/src/services/location/placeSearchRequestAuthority.ts) is a separate, executable example of this pattern for one editor.
