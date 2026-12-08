import type { FairMeetingCandidate, RouteMetric, RoutingAttributionMetadata, RoutingCandidate, RoutingOrigin } from "./types.js";

const finite = (values: number[]) => values.filter((value) => Number.isFinite(value));
const mean = (values: number[]) => values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
const median = (values: number[]) => {
  if (values.length === 0) return null;
  const ordered = [...values].sort((left, right) => left - right);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 === 0 ? (ordered[middle - 1]! + ordered[middle]!) / 2 : ordered[middle]!;
};

type Ranked = Omit<FairMeetingCandidate, "fairnessRank"> & { fairnessRank: number; score: readonly [number, number, number, number, number, number, string] };

export function rankFairMeetingCandidates(input: {
  participants: RoutingOrigin[];
  candidates: RoutingCandidate[];
  metrics: RouteMetric[];
  attribution: RoutingAttributionMetadata;
  calculatedAt: string;
  departureTime?: string | undefined;
}): FairMeetingCandidate[] {
  const participantById = new Map(input.participants.map((participant) => [participant.participantId, participant]));
  const ranked: Ranked[] = input.candidates.map((candidate) => {
    const routes = input.participants.map((participant) => input.metrics.find((metric) => metric.participantId === participant.participantId && metric.candidateId === candidate.candidateId) ?? {
      participantId: participant.participantId, candidateId: candidate.candidateId, reachable: false, durationSeconds: null, staticDurationSeconds: null, distanceMeters: null, providerStatus: "missing" as const, fallbackRoute: false,
    });
    const durations = finite(routes.flatMap((route) => route.reachable && route.durationSeconds !== null ? [route.durationSeconds] : []));
    const maximum = durations.length ? Math.max(...durations) : null;
    const minimum = durations.length ? Math.min(...durations) : null;
    const average = mean(durations);
    const total = durations.length ? durations.reduce((sum, value) => sum + value, 0) : null;
    const unreachable = routes.length - durations.length;
    const range = maximum !== null && minimum !== null ? maximum - minimum : null;
    const sourcePreference = candidate.preferenceMatch || candidate.source === "saved_place" ? 0 : 1;
    const participantRoutes = routes.map((route) => ({
      displayLabel: participantById.get(route.participantId)?.displayLabel ?? "Participant",
      reachable: route.reachable,
      durationSeconds: route.durationSeconds,
      distanceMeters: route.distanceMeters,
      fallbackRoute: route.fallbackRoute,
      ...(!route.reachable ? { unavailableReason: route.providerStatus as "no_route" | "provider_error" | "missing" } : {}),
    }));
    const summary = unreachable === 0
      ? `All ${routes.length} participants have a route; this option has the lowest remaining lexicographic fairness score among the available candidates.`
      : `${unreachable} participant${unreachable === 1 ? " does" : "s do"} not have a calculated route, so this result may not be balanced.`;
    return {
      candidate: (({ coordinate: _coordinate, ...sanitized }) => sanitized)(candidate),
      participantRoutes,
      maximumDurationSeconds: maximum,
      minimumDurationSeconds: minimum,
      meanDurationSeconds: average,
      medianDurationSeconds: median(durations),
      durationRangeSeconds: range,
      totalDurationSeconds: total,
      reachableParticipantCount: durations.length,
      totalParticipantCount: routes.length,
      fairnessRank: 0,
      fairnessExplanation: { basis: "lexicographic_travel_time_balance" as const, allParticipantsReachable: unreachable === 0, summary },
      attribution: input.attribution,
      calculatedAt: input.calculatedAt,
      ...(input.departureTime ? { departureTime: input.departureTime } : {}),
      score: [unreachable, maximum ?? Number.MAX_SAFE_INTEGER, range ?? Number.MAX_SAFE_INTEGER, average ?? Number.MAX_SAFE_INTEGER, total ?? Number.MAX_SAFE_INTEGER, sourcePreference, candidate.candidateId] as const,
    };
  });
  ranked.sort((left, right) => {
    for (let index = 0; index < 6; index += 1) {
      const difference = (left.score[index] as number) - (right.score[index] as number);
      if (difference !== 0) return difference;
    }
    return String(left.score[6]).localeCompare(String(right.score[6]));
  });
  return ranked.map(({ score: _score, ...candidate }, index) => ({ ...candidate, fairnessRank: index + 1 }));
}
