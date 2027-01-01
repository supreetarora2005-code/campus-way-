# CampusWay RNSIT pedestrian graph

This document explains how the verified pedestrian graph is built, how routing
uses it, and what still requires manual survey work.

The full audit lives in
[`campusway-graph-verification-report.md`](./campusway-graph-verification-report.md)
and in the machine-readable `src/data/campusway_verification_report.json`.

## Source data (never modified)

- `src/data/survey-source/SOURCE_track_and_markers_original.gpx` — 716 walking
  track samples and the on-site waypoint markers.
- `src/data/survey-source/SOURCE_markers_original.gpx` — waypoint-only export.
- `src/data/campusway_locations.json` — the 41 CampusWay destinations audited for
  access.
- `src/data/campusway_graph.json` — the previous provisional network; kept as
  provenance (still contains 0 verified edges by design).

No coordinates, paths or entrances are invented. Every graph edge and access
link traces back to recorded GPS samples.

## Rebuilding the graph

```bash
node src/data/survey-source/build-pedestrian-graph.mjs
```

The builder writes:

- `src/data/campusway_pedestrian_graph.json` — nodes, edges, access points.
- `src/data/campusway_verification_report.json` — audit data.
- `docs/campusway-graph-verification-report.md` — human readable report.

### How the graph is derived

1. Parse every GPX sample (lat/lon/time/HDOP). The untimed final sample is kept
   and flagged, never given a timestamp.
2. Classify each consecutive sample pair. A segment fails when sample timing is
   missing, the gap exceeds 12 s, implied walking speed exceeds 2.2 m/s, a step
   exceeds 30 m, or HDOP is worse than 5.
3. Collapse stationary GPS pauses and simplify the trace with Douglas–Peucker
   (3 m) to remove jitter while keeping the walked shape.
4. Weld repeated passes within a 7 m snap radius (vertex → nearest node or edge
   projection) to merge visits to the same walkway into shared nodes and edges.
   Junctions whose welded visits are spread beyond 3.5 m are flagged as
   suspicious intersections for review.
5. Verify each edge from its recorded traversals. Only edges with at least one
   fully clean traversal are `verified_pedestrian_edge` and routing eligible.
6. Audit every destination: a surveyed marker within 8 m of the verified
   network becomes a `surveyed_access_point` (route ends at the surveyed marker,
   never at a building centre); 8–20 m is `provisional_access_point` (not
   routing eligible); beyond 20 m is `unverified_access_point`; destinations
   without coordinates are reported separately.

## Routing priority

`src/navigation/route-service.ts` resolves walking routes in this order:

1. **Verified CampusWay graph** when both endpoints connect to the verified
   network (`Dijkstra` / `A*` in `src/navigation/graph-routing.ts`).
2. **Combined graph + Mapbox** when one end is off the graph but can be anchored
   reliably (≤ 500 m to a verified node): Mapbox covers the off-graph section,
   the verified graph covers the campus section.
3. **Mapbox walking directions** for paths outside the verified graph.
4. **Clear explanation** when no valid route exists — including whether the
   destination is provisional, unverified, missing a surveyed coordinate, or
   only reachable through a failed GPS segment.

Live GPS snapping to the graph uses the nearest verified node within 35 m.

## Development-only graph inspector

In `npm run dev` only, the Explore map shows a **Graph inspector · DEV** button.
It displays verified/unverified edges in distinct styles, access links, missing
access connections, node kinds, component colouring, and lets you click any edge
or node to inspect its metadata. The component is compiled out of production
builds (`import.meta.env.DEV`), which is verified by grepping the built bundle.

## What still needs manual survey work

See the "Missing connections and manual verification list" and "Suspicious
intersections" sections in the verification report. In summary (current data):

- 13 destinations have surveyed markers 8–20 m from the verified walkway
  (provisional access — need an on-site walked spur or entrance confirmation).
- 5 destinations are more than 20 m from the verified network (including Main
  Gate, which only touches the untimed GPS-gap segment).
- 7 plan-only destinations have no surveyed coordinate.
- 2 junctions are formed by welding passes 5–5.9 m apart and should be checked
  on site.
- The final track sample has no timestamp (GPS gap) and is kept unverified.

Supplying surveyed entrance/access coordinates (or an additional walked track
covering those access paths) is what will unlock routing for the remaining
destinations.
