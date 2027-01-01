import { useEffect, useMemo, useState } from 'react';
import type mapboxgl from 'mapbox-gl';
import type { GeoJSONSource } from 'mapbox-gl';
import {
  PEDESTRIAN_GRAPH,
  PEDESTRIAN_GRAPH_REPORT,
  type PedestrianGraphEdge,
  type PedestrianGraphNode,
} from '@/data/pedestrian-graph';

/**
 * Development-only pedestrian graph inspection mode.
 *
 * This component is rendered only when `import.meta.env.DEV` is true, so the
 * controls never ship in a production build.
 */

const DEV_GRAPH_INSPECTOR = import.meta.env.DEV === true && import.meta.env.PROD !== true;

type Feature = {
  type: 'Feature';
  properties: Record<string, string | number>;
  geometry: {
    type: 'LineString' | 'Point';
    coordinates: [number, number][] | [number, number];
  };
};

type FeatureCollection = { type: 'FeatureCollection'; features: Feature[] };

const SOURCE_VERIFIED = 'campusway-inspect-verified';
const SOURCE_UNVERIFIED = 'campusway-inspect-unverified';
const SOURCE_NODES = 'campusway-inspect-nodes';
const SOURCE_ACCESS_OK = 'campusway-inspect-access-ok';
const SOURCE_ACCESS_MISSING = 'campusway-inspect-access-missing';
const LAYER_UNVERIFIED = 'campusway-inspect-unverified-line';
const LAYER_VERIFIED = 'campusway-inspect-verified-line';
const LAYER_ACCESS_OK = 'campusway-inspect-access-ok-line';
const LAYER_ACCESS_MISSING = 'campusway-inspect-access-missing-line';
const LAYER_NODES = 'campusway-inspect-nodes-circle';
const LAYER_NODE_LABELS = 'campusway-inspect-nodes-label';

const COMPONENT_PALETTE = [
  '#2563eb',
  '#dc2626',
  '#16a34a',
  '#9333ea',
  '#ea580c',
  '#0891b2',
  '#ca8a04',
  '#db2777',
];

function lineFeature(
  coordinates: [number, number][],
  properties: Record<string, string | number>
): Feature {
  return {
    type: 'Feature',
    properties,
    geometry: { type: 'LineString', coordinates },
  };
}

function pointFeature(
  coordinate: [number, number],
  properties: Record<string, string | number>
): Feature {
  return {
    type: 'Feature',
    properties,
    geometry: { type: 'Point', coordinates: coordinate },
  };
}

function edgeFeature(edge: PedestrianGraphEdge): Feature {
  return lineFeature(
    edge.geometry.map(([latitude, longitude]) => [longitude, latitude] as [number, number]),
    {
      kind: 'edge',
      id: edge.id,
      status: edge.status,
      distanceMeters: edge.distanceMeters,
      reasons: edge.verification.reasons.join(', ') || 'none',
      traversals: edge.verification.traversals.length,
      origin: edge.origin,
      from: edge.from,
      to: edge.to,
    }
  );
}

function nodeFeature(node: PedestrianGraphNode): Feature {
  return pointFeature([node.longitude, node.latitude], {
    kind: 'node',
    id: node.id,
    nodeKind: node.kind,
    degree: node.degree,
    verifiedDegree: node.verifiedDegree,
    visitSpreadMeters: node.visitSpreadMeters,
    component: node.componentIndex,
    componentColor: COMPONENT_PALETTE[node.componentIndex % COMPONENT_PALETTE.length],
    members: node.memberSamples.join(','),
  });
}

function collections() {
  const verified: FeatureCollection = {
    type: 'FeatureCollection',
    features: PEDESTRIAN_GRAPH.edges
      .filter((edge) => edge.routingEligible)
      .map(edgeFeature),
  };
  const unverified: FeatureCollection = {
    type: 'FeatureCollection',
    features: PEDESTRIAN_GRAPH.edges
      .filter((edge) => !edge.routingEligible)
      .map(edgeFeature),
  };
  const nodes: FeatureCollection = {
    type: 'FeatureCollection',
    features: PEDESTRIAN_GRAPH.nodes.map(nodeFeature),
  };
  const accessOkFeatures: Feature[] = [];
  const accessMissingFeatures: Feature[] = [];
  for (const access of PEDESTRIAN_GRAPH.accessPoints) {
    const properties = {
      kind: 'access',
      id: access.locationId,
      location: access.locationName,
      status: access.status,
      distanceMeters: access.nearestVerifiedGraphDistanceMeters,
      nearestUnverified:
        access.nearestUnverifiedSegmentDistanceMeters === null
          ? 'n/a'
          : access.nearestUnverifiedSegmentDistanceMeters,
      note: access.note,
    };
    if (access.accessLinkGeometry && access.accessLinkGeometry.length >= 2) {
      accessOkFeatures.push(
        lineFeature(
          access.accessLinkGeometry.map(([latitude, longitude]) => [longitude, latitude]),
          properties
        )
      );
    } else if (access.nearestVerifiedGraphPoint) {
      const [snapLat, snapLon] = access.nearestVerifiedGraphPoint;
      const [markerLat, markerLon] = access.markerCoordinate;
      accessMissingFeatures.push(
        lineFeature(
          [
            [snapLon, snapLat],
            [markerLon, markerLat],
          ],
          properties
        )
      );
    }
  }
  return {
    verified,
    unverified,
    nodes,
    accessOk: { type: 'FeatureCollection', features: accessOkFeatures } as FeatureCollection,
    accessMissing: { type: 'FeatureCollection', features: accessMissingFeatures } as FeatureCollection,
  };
}

interface GraphInspectorProps {
  map: mapboxgl.Map | null;
  mapReady: boolean;
}

interface SelectedFeature {
  label: string;
  properties: Record<string, string | number>;
}

export default function GraphInspector({ map, mapReady }: GraphInspectorProps) {
  const [open, setOpen] = useState(false);
  const [layers, setLayers] = useState({
    nodes: true,
    verified: true,
    unverified: true,
    access: true,
    missing: true,
    components: false,
  });
  const [selected, setSelected] = useState<SelectedFeature | null>(null);

  const data = useMemo(() => collections(), []);
  const stats = PEDESTRIAN_GRAPH_REPORT.stats;

  useEffect(() => {
    if (!map || !mapReady || !open) return;
    const collection = (value: FeatureCollection) =>
      value as unknown as Parameters<GeoJSONSource['setData']>[0];

    if (!map.getSource(SOURCE_VERIFIED)) {
      map.addSource(SOURCE_VERIFIED, { type: 'geojson', data: collection(data.verified) });
    }
    if (!map.getSource(SOURCE_UNVERIFIED)) {
      map.addSource(SOURCE_UNVERIFIED, { type: 'geojson', data: collection(data.unverified) });
    }
    if (!map.getSource(SOURCE_NODES)) {
      map.addSource(SOURCE_NODES, { type: 'geojson', data: collection(data.nodes) });
    }
    if (!map.getSource(SOURCE_ACCESS_OK)) {
      map.addSource(SOURCE_ACCESS_OK, { type: 'geojson', data: collection(data.accessOk) });
    }
    if (!map.getSource(SOURCE_ACCESS_MISSING)) {
      map.addSource(SOURCE_ACCESS_MISSING, {
        type: 'geojson',
        data: collection(data.accessMissing),
      });
    }

    if (!map.getLayer(LAYER_ACCESS_MISSING)) {
      map.addLayer({
        id: LAYER_ACCESS_MISSING,
        type: 'line',
        source: SOURCE_ACCESS_MISSING,
        paint: {
          'line-color': '#f59e0b',
          'line-width': 2,
          'line-dasharray': [1, 1.5],
        },
      });
    }
    if (!map.getLayer(LAYER_ACCESS_OK)) {
      map.addLayer({
        id: LAYER_ACCESS_OK,
        type: 'line',
        source: SOURCE_ACCESS_OK,
        paint: {
          'line-color': '#7c3aed',
          'line-width': 2.5,
        },
      });
    }
    if (!map.getLayer(LAYER_UNVERIFIED)) {
      map.addLayer({
        id: LAYER_UNVERIFIED,
        type: 'line',
        source: SOURCE_UNVERIFIED,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#dc2626',
          'line-width': 4,
          'line-dasharray': [1.5, 1.5],
        },
      });
    }
    if (!map.getLayer(LAYER_VERIFIED)) {
      map.addLayer({
        id: LAYER_VERIFIED,
        type: 'line',
        source: SOURCE_VERIFIED,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#0f766e',
          'line-width': 4,
        },
      });
    }
    if (!map.getLayer(LAYER_NODES)) {
      map.addLayer({
        id: LAYER_NODES,
        type: 'circle',
        source: SOURCE_NODES,
        paint: {
          'circle-radius': [
            'case',
            ['==', ['get', 'nodeKind'], 'junction'],
            6,
            ['==', ['get', 'nodeKind'], 'endpoint'],
            5,
            3.2,
          ],
          'circle-color': [
            'case',
            ['==', ['get', 'nodeKind'], 'junction'],
            '#111827',
            ['==', ['get', 'nodeKind'], 'endpoint'],
            '#7c3aed',
            '#ffffff',
          ],
          'circle-stroke-color': '#0f172a',
          'circle-stroke-width': ['case', ['==', ['get', 'nodeKind'], 'path_point'], 1.5, 1],
        },
      });
    }
    if (!map.getLayer(LAYER_NODE_LABELS)) {
      map.addLayer({
        id: LAYER_NODE_LABELS,
        type: 'symbol',
        source: SOURCE_NODES,
        minzoom: 17.6,
        layout: {
          'text-field': ['get', 'id'],
          'text-size': 10,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#0f172a',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.4,
        },
      });
    }

    const handleFeatureClick = (
      event: mapboxgl.MapLayerMouseEvent,
      type: 'edge' | 'node' | 'access'
    ) => {
      const feature = event.features?.[0] as
        | { properties?: Record<string, unknown> }
        | undefined;
      if (!feature) return;
      const properties = (feature.properties ?? {}) as Record<string, string | number>;
      setSelected({
        label:
          type === 'node'
            ? `Node ${properties.id}`
            : type === 'access'
              ? `Access: ${properties.location}`
              : `Edge ${properties.id}`,
        properties,
      });
    };
    const clickVerification = (event: mapboxgl.MapLayerMouseEvent) =>
      handleFeatureClick(event, 'edge');
    const clickUnverified = (event: mapboxgl.MapLayerMouseEvent) =>
      handleFeatureClick(event, 'edge');
    const clickNode = (event: mapboxgl.MapLayerMouseEvent) => handleFeatureClick(event, 'node');
    const clickAccess = (event: mapboxgl.MapLayerMouseEvent) =>
      handleFeatureClick(event, 'access');

    map.on('click', LAYER_VERIFIED, clickVerification);
    map.on('click', LAYER_UNVERIFIED, clickUnverified);
    map.on('click', LAYER_NODES, clickNode);
    map.on('click', LAYER_ACCESS_OK, clickAccess);
    map.on('click', LAYER_ACCESS_MISSING, clickAccess);

    return () => {
      map.off('click', LAYER_VERIFIED, clickVerification);
      map.off('click', LAYER_UNVERIFIED, clickUnverified);
      map.off('click', LAYER_NODES, clickNode);
      map.off('click', LAYER_ACCESS_OK, clickAccess);
      map.off('click', LAYER_ACCESS_MISSING, clickAccess);
    };
  }, [data, map, mapReady, open]);

  useEffect(() => {
    if (!map || !mapReady || !open) return;
    const visibility = (id: string, shown: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', shown ? 'visible' : 'none');
    };
    visibility(LAYER_VERIFIED, layers.verified);
    visibility(LAYER_UNVERIFIED, layers.unverified);
    visibility(LAYER_NODES, layers.nodes);
    visibility(LAYER_NODE_LABELS, layers.nodes);
    visibility(LAYER_ACCESS_OK, layers.access);
    visibility(LAYER_ACCESS_MISSING, layers.missing);
    if (map.getLayer(LAYER_NODES)) {
      map.setPaintProperty(
        LAYER_NODES,
        'circle-color',
        layers.components
          ? ['get', 'componentColor']
          : [
              'case',
              ['==', ['get', 'nodeKind'], 'junction'],
              '#111827',
              ['==', ['get', 'nodeKind'], 'endpoint'],
              '#7c3aed',
              '#ffffff',
            ]
      );
    }
  }, [layers, map, mapReady, open]);

  if (!DEV_GRAPH_INSPECTOR) return null;

  const toggleLayer = (key: keyof typeof layers) =>
    setLayers((current) => ({ ...current, [key]: !current[key] }));

  return (
    <div className="absolute bottom-3 right-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="rounded-full border border-amber-400 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 shadow-card hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      >
        {open ? 'Close graph inspector' : 'Graph inspector · DEV'}
      </button>

      {open && (
        <section
          aria-label="Pedestrian graph inspector"
          className="max-h-[460px] w-[330px] max-w-full overflow-y-auto rounded-2xl border border-navy-200 bg-white/95 p-3 text-[11px] leading-relaxed text-navy-800 shadow-card backdrop-blur"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-navy-900">Pedestrian graph inspector</h3>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900">
              dev only
            </span>
          </div>

          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
            {[
              ['Nodes', stats.graphNodes],
              ['Edges', stats.graphEdges],
              ['Verified edges', stats.verifiedEdges],
              ['Unverified edges', stats.unverifiedEdges],
              ['Junctions', stats.junctions],
              ['Suspicious', stats.suspiciousIntersections],
              ['Connected dest.', stats.destinationsConnected],
              ['Needs review', stats.destinationsRequiringVerification + stats.destinationsDisconnected],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between gap-2 rounded-lg bg-navy-50 px-2 py-1">
                <dt className="text-navy-600">{label}</dt>
                <dd className="font-semibold text-navy-900">{value}</dd>
              </div>
            ))}
          </dl>

          <fieldset className="mt-3">
            <legend className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">
              Layers
            </legend>
            <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1">
              {(
                [
                  ['nodes', 'Nodes'],
                  ['verified', 'Verified edges'],
                  ['unverified', 'Unverified edges'],
                  ['access', 'Access links'],
                  ['missing', 'Missing access'],
                  ['components', 'Colour by component'],
                ] as Array<[keyof typeof layers, string]>
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 text-navy-700">
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={() => toggleLayer(key)}
                    className="size-3.5 accent-teal-700"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-navy-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 bg-[#0f766e]" /> verified
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#dc2626]" /> unverified
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 bg-[#7c3aed]" /> access
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#f59e0b]" /> missing
            </span>
          </div>

          {selected && (
            <div className="mt-3 rounded-xl border border-navy-200 bg-navy-50 p-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-navy-900">{selected.label}</p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-[10px] font-semibold text-navy-500 hover:text-navy-800"
                >
                  clear
                </button>
              </div>
              <dl className="mt-1 space-y-0.5">
                {Object.entries(selected.properties).map(([key, value]) => (
                  <div key={key} className="flex gap-2">
                    <dt className="w-24 shrink-0 text-navy-500">{key}</dt>
                    <dd className="min-w-0 break-words font-mono text-[10px] text-navy-800">
                      {String(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="mt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">
              Missing / unverified connections ({PEDESTRIAN_GRAPH_REPORT.missingConnections.length})
            </p>
            <ul className="mt-1 space-y-1">
              {PEDESTRIAN_GRAPH_REPORT.missingConnections.map((item) => (
                <li
                  key={item.locationId}
                  className="flex items-start justify-between gap-2 rounded-lg bg-navy-50 px-2 py-1"
                >
                  <span className="text-navy-800">{item.locationName}</span>
                  <span className="shrink-0 font-mono text-[10px] text-amber-800">{item.status}</span>
                </li>
              ))}
            </ul>
          </div>

          {PEDESTRIAN_GRAPH_REPORT.suspiciousIntersections.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">
                Suspicious intersections
              </p>
              <ul className="mt-1 space-y-1">
                {PEDESTRIAN_GRAPH_REPORT.suspiciousIntersections.map((item) => (
                  <li key={item.nodeId} className="rounded-lg bg-amber-50 px-2 py-1 text-amber-900">
                    {item.nodeId}: visits spread {item.visitSpreadMeters} m (samples {item.memberSamples.join(', ')})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
