# CampusWay RNSIT pedestrian graph verification report

_Generated from the original survey files. Do not edit by hand; run `node src/data/survey-source/build-pedestrian-graph.mjs`._

## Summary

| Metric | Value |
| --- | --- |
| Total GPS points | 716 |
| Total surveyed GPS segments | 715 |
| GPS segments failing geometry checks | 17 |
| Stationary stops detected | 20 |
| Graph nodes | 90 |
| Graph edges | 98 |
| Verified pedestrian edges | 95 |
| Surveyed but unverified edges | 3 |
| Verified network length | 1925.2 m |
| Junctions | 15 |
| Suspicious intersections requiring review | 2 |
| Verified connected components | 1 |
| Isolated verified nodes | 2 |
| Destinations audited | 41 |
| Destinations connected to the verified graph (<= 8 m) | 16 |
| Destinations requiring manual verification (8-20 m) | 13 |
| Destinations disconnected (> 20 m) | 5 |
| Destinations without surveyed coordinates | 7 |

## Verification policy

Only the user-confirmed walking GPS track is used as evidence of walkable paths. An edge is classified verified_pedestrian_edge when at least one of its recorded traversals has timed samples, no sample gap above 12 s, no implausible walking speed above 2.2 m/s, no step above 30 m and HDOP <= 5 for every contributing sample. Edges produced only by flagged samples are kept as surveyed_unverified_segment and are never routing-eligible.

A surveyed destination marker within 8 m of the verified network is attached as a surveyed_access_point (routing eligible). Markers 8-20 m away are provisional and never routing-eligible. Markers beyond 20 m or without coordinates are reported as disconnected. No coordinates or entrances are invented.

Thresholds: `{"simplifyToleranceMeters":3,"snapToleranceMeters":7,"maxSampleGapSeconds":12,"maxWalkingSpeedMps":2.2,"maxAcceptableHdop":5,"maxStepMeters":30,"accessOnPathMeters":8,"accessProvisionalMeters":20,"stationaryRadiusMeters":3,"stationaryMinSeconds":30,"stationaryMinSamples":4,"junctionReviewSpreadMeters":3.5}`

## GPS gaps and flagged segments

| From | To | Distance | dt | Speed | Issues |
| --- | --- | --- | --- | --- | --- |
| gps_0001 | gps_0002 | 12.9 m | 6 s | 2.15 m/s | poor_hdop |
| gps_0002 | gps_0003 | 1.93 m | 5 s | 0.39 m/s | poor_hdop |
| gps_0290 | gps_0291 | 1.33 m | 10 s | 0.13 m/s | poor_hdop |
| gps_0291 | gps_0292 | 1.48 m | 7 s | 0.21 m/s | poor_hdop |
| gps_0292 | gps_0293 | 1.37 m | 6 s | 0.23 m/s | poor_hdop |
| gps_0293 | gps_0294 | 0.57 m | 7 s | 0.08 m/s | poor_hdop |
| gps_0294 | gps_0295 | 0.64 m | 7 s | 0.09 m/s | poor_hdop |
| gps_0295 | gps_0296 | 0.52 m | 7 s | 0.07 m/s | poor_hdop |
| gps_0296 | gps_0297 | 0.18 m | 7 s | 0.03 m/s | poor_hdop |
| gps_0297 | gps_0298 | 0.24 m | 8 s | 0.03 m/s | poor_hdop |
| gps_0298 | gps_0299 | 0.75 m | 5 s | 0.15 m/s | poor_hdop |
| gps_0299 | gps_0300 | 1.52 m | 7 s | 0.22 m/s | poor_hdop |
| gps_0300 | gps_0301 | 0.32 m | 6 s | 0.05 m/s | poor_hdop |
| gps_0301 | gps_0302 | 0.3 m | 5 s | 0.06 m/s | poor_hdop |
| gps_0302 | gps_0303 | 2.81 m | 6 s | 0.47 m/s | poor_hdop |
| gps_0303 | gps_0304 | 1.67 m | 6 s | 0.28 m/s | poor_hdop |
| gps_0715 | gps_0716 | 25.75 m | n/a s | n/a m/s | untimed_sample, poor_hdop |

## Surveyed but unverified segments

| Edge | From | To | Distance | Reasons |
| --- | --- | --- | --- | --- |
| edge_0001 | node_0001 | node_0002 | 12.9 m | poor_hdop |
| edge_0002 | node_0002 | node_0003 | 11.2 m | poor_hdop |
| edge_0098 | node_0081 | node_0082 | 27.5 m | untimed_sample, poor_hdop |

## Suspicious intersections (manual review)

| Node | Coordinate | Visit spread | Samples |
| --- | --- | --- | --- |
| node_0001 | 12.9023886, 77.5191475 | 5 m | 1, 686 |
| node_0031 | 12.9010419, 77.5175825 | 5.9 m | 286, 306, 390 |

## Stationary stops (survey pauses)

| Samples | Duration | Coordinate |
| --- | --- | --- |
| gps_0037-gps_0046 | 48 s | 12.9015699, 77.5190513 |
| gps_0084-gps_0090 | 33 s | 12.9003836, 77.5186745 |
| gps_0093-gps_0099 | 31 s | 12.9003014, 77.5186256 |
| gps_0107-gps_0114 | 38 s | 12.9000417, 77.5185713 |
| gps_0149-gps_0155 | 30 s | 12.9000141, 77.517379 |
| gps_0157-gps_0171 | 75 s | 12.8999962, 77.5172538 |
| gps_0195-gps_0203 | 42 s | 12.9005797, 77.5174666 |
| gps_0230-gps_0242 | 63 s | 12.9007574, 77.5180885 |
| gps_0287-gps_0292 | 34 s | 12.9010353, 77.5175632 |
| gps_0293-gps_0305 | 76 s | 12.9010443, 77.5175326 |
| gps_0312-gps_0318 | 32 s | 12.9012469, 77.5176613 |
| gps_0418-gps_0428 | 53 s | 12.9019945, 77.5172803 |
| gps_0443-gps_0449 | 33 s | 12.9018542, 77.5178842 |
| gps_0452-gps_0461 | 48 s | 12.9019783, 77.5178989 |
| gps_0521-gps_0536 | 79 s | 12.902271, 77.5186613 |
| gps_0593-gps_0615 | 114 s | 12.9024359, 77.5175404 |
| gps_0616-gps_0627 | 59 s | 12.9024229, 77.517565 |
| gps_0645-gps_0653 | 43 s | 12.9023471, 77.5181298 |
| gps_0679-gps_0699 | 106 s | 12.902434, 77.5191292 |
| gps_0702-gps_0715 | 70 s | 12.9025364, 77.5191444 |

## Destination access audit

| Destination | Status | Distance to verified graph | Nearest unverified segment | Note |
| --- | --- | --- | --- | --- |
| Main Gate | unverified_access_point | 25.1 m | 0.1 m | Marker touches a surveyed segment that failed verification (GPS gap or poor HDOP), and is more than 20 m from the verified network. Manual verification required. |
| CPRD | provisional_access_point | 9 m | 7.1 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Civil & AIML Block | provisional_access_point | 18.6 m | 179.2 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Mechanical Block | surveyed_access_point | 5.7 m | 65.3 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| Administrative Block | surveyed_access_point | 1.9 m | 56.3 m | Surveyed marker lies on the verified walked network. |
| Canteen | provisional_access_point | 10.4 m | 218.6 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| IT Block & MCA | surveyed_access_point | 6.2 m | 139 m | Surveyed marker lies on the verified walked network. |
| New CSE Block | surveyed_access_point | 2.4 m | 140.4 m | Surveyed marker lies on the verified walked network. |
| ECE & VLSI Block | surveyed_access_point | 0.8 m | 153.2 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| Department of Physical Education & Sports | surveyed_access_point | 3.1 m | 107.8 m | Surveyed marker lies on the verified walked network. |
| Centre of Excellence | unverified_access_point | 26.2 m | 272.6 m | Surveyed marker is more than 20 m from the verified pedestrian graph. |
| Boys Hostel | provisional_access_point | 10.2 m | 214.3 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Girls Hostel | surveyed_access_point | 3.5 m | 180.3 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| Student Activity Centre | provisional_access_point | 12.8 m | 11.4 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Mini Auditorium | provisional_access_point | 13.2 m | 218.4 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Library | surveyed_access_point | 6.9 m | 228.1 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| MBA Block | surveyed_access_point | 0.9 m | 127.6 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| PU College | surveyed_access_point | 0.1 m | 213.5 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| First Grade College | surveyed_access_point | 2.1 m | 258.4 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |
| Cyber Security & Architecture Block | provisional_access_point | 9.2 m | 192.5 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Department of BCA | provisional_access_point | 12.3 m | 223.8 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Controller of Examination | surveyed_access_point | 6.6 m | 120.4 m | Surveyed marker lies on the verified walked network. |
| Gymnasium | surveyed_access_point | 7.1 m | 108.1 m | Surveyed marker lies on the verified walked network. |
| C Ground | unverified_access_point | 43.7 m | 375 m | Surveyed marker is more than 20 m from the verified pedestrian graph. |
| Shiva Temple | provisional_access_point | 19.5 m | 260.1 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Gallery Area | provisional_access_point | 8.4 m | 69.1 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Canara Bank | provisional_access_point | 12.4 m | 70.1 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| RN Shetty Statue | unverified_access_point | 26.8 m | 172.1 m | Surveyed marker is more than 20 m from the verified pedestrian graph. |
| Dr. R.N. Shetty Auditorium | surveyed_access_point | 3.7 m | 210.6 m | Surveyed marker lies on the verified walked network. |
| Basketball Court | provisional_access_point | 10.3 m | 29.9 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Washroom | provisional_access_point | 8.8 m | 79.9 m | Connected only by proximity; the access path has not been surveyed. Manual verification required. |
| Parking Area | surveyed_access_point | 4.2 m | 262.9 m | Surveyed marker lies on the verified walked network. |
| RNS International School | unverified_access_point | 22.2 m | 311.9 m | Surveyed marker is more than 20 m from the verified pedestrian graph. |
| Department of BBA | surveyed_access_point | 5.1 m | 223 m | Surveyed marker reaches the verified walked network within the 8 m access threshold. |

## Missing connections and manual verification list

- **Main Gate** — unverified_access_point (25.1 m from verified graph): Marker touches a surveyed segment that failed verification (GPS gap or poor HDOP), and is more than 20 m from the verified network. Manual verification required.
- **CPRD** — provisional_access_point (9 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Civil & AIML Block** — provisional_access_point (18.6 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Canteen** — provisional_access_point (10.4 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Centre of Excellence** — unverified_access_point (26.2 m from verified graph): Surveyed marker is more than 20 m from the verified pedestrian graph.
- **Boys Hostel** — provisional_access_point (10.2 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Student Activity Centre** — provisional_access_point (12.8 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Mini Auditorium** — provisional_access_point (13.2 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Cyber Security & Architecture Block** — provisional_access_point (9.2 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Department of BCA** — provisional_access_point (12.3 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **C Ground** — unverified_access_point (43.7 m from verified graph): Surveyed marker is more than 20 m from the verified pedestrian graph.
- **Shiva Temple** — provisional_access_point (19.5 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Gallery Area** — provisional_access_point (8.4 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Canara Bank** — provisional_access_point (12.4 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **RN Shetty Statue** — unverified_access_point (26.8 m from verified graph): Surveyed marker is more than 20 m from the verified pedestrian graph.
- **Basketball Court** — provisional_access_point (10.3 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **Washroom** — provisional_access_point (8.8 m from verified graph): Connected only by proximity; the access path has not been surveyed. Manual verification required.
- **RNS International School** — unverified_access_point (22.2 m from verified graph): Surveyed marker is more than 20 m from the verified pedestrian graph.
- **Academic Block 1** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Academic Block 2** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Academic Block 3** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Academic Block 4** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Academic Block 5** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Seminar Hall** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.
- **Play Ground** — no_surveyed_coordinate: Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.

## Verified connected components

- 88 nodes, 95 edges

## Survey limitations

- The survey consists of one continuous walking track. Walkways that were not walked are absent from the graph and must not be inferred.
- GPS accuracy limits junction confidence: junctions formed by welding visits within 7 m are flagged as suspicious when visits are spread beyond 3.5 m.
- Survey waypoints are on-site markers, not confirmed building entrances. Access links within 8 m of the walked network are routing eligible; 8-20 m links require manual verification in the field.
- No georeferenced building footprints are available, so the graph cannot check whether a segment runs through a building.
- The final track sample has no timestamp (GPS gap) and is kept as an unverified segment rather than a verified edge.
