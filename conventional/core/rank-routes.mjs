import { pathToFileURL } from "node:url";
import { rankFairMeetingCandidates } from "../../source/server/src/routing/fairness.ts";

// Rows are invented travelers; columns are invented meeting places. Null means no route.
export function parseMatrix(text) {
  const invalid = () => new RangeError("Expected a 2 by 2 JSON matrix of integer seconds (0–14400) or null.");
  if (typeof text !== "string" || text.length > 128) throw invalid();
  let rows;
  try { rows = JSON.parse(text); } catch { throw invalid(); }
  if (!Array.isArray(rows) || rows.length !== 2 || !rows.every(row =>
    Array.isArray(row) && row.length === 2 && row.every(seconds =>
      seconds === null || (Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 14400)
    )
  )) throw invalid();
  return rows;
}

export function rankSyntheticMatrix(text) {
  const matrix = parseMatrix(text);
  const participants = ["Apricot", "Plum"].map((displayLabel, i) => ({
    participantId: "origin-" + i, displayLabel, travelMode: "drive", coordinate: {latitude: 1, longitude: i}
  }));
  const candidates = ["Invented Hazel Cafe", "Invented Fern Cafe"].map((displayName, i) => ({
    candidateId: "place-" + i, displayName, source: "selected_coordinate", sourceConfidence: "approximate_area",
    coordinate: {latitude: 2, longitude: i}
  }));
  // This entry starts with supplied normalized durations. Provider parsing runs separately in the integration test.
  const metrics = matrix.flatMap((row, i) => row.map((seconds, j) => ({
    participantId: participants[i].participantId, candidateId: candidates[j].candidateId,
    reachable: seconds !== null, durationSeconds: seconds, staticDurationSeconds: null, distanceMeters: null,
    providerStatus: seconds === null ? "no_route" : "ok", fallbackRoute: false
  })));
  const ranked = rankFairMeetingCandidates({
    participants, candidates, metrics, calculatedAt: "2034-03-01T12:00:00Z",
    attribution: {providerId: "google_routes", displayText: "Google Maps", required: true}
  });
  return ranked.map(row => ({
    place: row.candidate.displayName, rank: row.fairnessRank, longestSeconds: row.maximumDurationSeconds,
    spreadSeconds: row.durationRangeSeconds, legs: row.participantRoutes.map(leg => leg.durationSeconds)
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new RangeError("Supply exactly one synthetic route matrix.");
    console.log(JSON.stringify({source: "synthetic normalized durations", places: rankSyntheticMatrix(process.argv[2])}, null, 2));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
