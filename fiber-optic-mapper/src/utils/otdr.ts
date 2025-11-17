import { Cable, CentralOptica, CaixaEmenda, CaixaTerminacaoDerivacao, CaixaTerminacaoOptica, PTO, AppState } from '../types';

/**
 * Calculate distance between two geographic points using Haversine formula
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Calculate total distance of a polyline
 */
export function calculatePolylineDistance(coordinates: [number, number][]): number {
  let totalDistance = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const [lat1, lon1] = coordinates[i];
    const [lat2, lon2] = coordinates[i + 1];
    totalDistance += calculateDistance(lat1, lon1, lat2, lon2);
  }
  return totalDistance;
}

/**
 * Get element coordinates by type and ID
 */
function getElementCoordinates(
  state: AppState,
  type: string,
  id: string
): { latitude: number; longitude: number } | null {
  switch (type) {
    case 'central':
      const central = state.centrais.find(c => c.id === id);
      return central ? { latitude: central.latitude, longitude: central.longitude } : null;
    case 'ceo':
      const ceo = state.caixasEmenda.find(c => c.id === id);
      return ceo ? { latitude: ceo.latitude, longitude: ceo.longitude } : null;
    case 'cto_deriv':
      const deriv = state.caixasDerivacao.find(c => c.id === id);
      return deriv ? { latitude: deriv.latitude, longitude: deriv.longitude } : null;
    case 'cto_comum':
      const comum = state.caixasOpticas.find(c => c.id === id);
      return comum ? { latitude: comum.latitude, longitude: comum.longitude } : null;
    case 'pto':
      const pto = state.ptos.find(p => p.id === id);
      return pto ? { latitude: pto.latitude, longitude: pto.longitude } : null;
    default:
      return null;
  }
}

/**
 * Get technical reserve for an element
 */
function getTechnicalReserve(state: AppState, type: string, id: string): number {
  switch (type) {
    case 'ceo':
      return state.caixasEmenda.find(c => c.id === id)?.technicalReserveMeters || 0;
    case 'cto_deriv':
      return state.caixasDerivacao.find(c => c.id === id)?.technicalReserveMeters || 0;
    case 'cto_comum':
      return state.caixasOpticas.find(c => c.id === id)?.technicalReserveMeters || 0;
    case 'pto':
      return state.ptos.find(p => p.id === id)?.technicalReserveMeters || 0;
    default:
      return 0;
  }
}

/**
 * Build route from Central to end point following PON
 */
export function buildRoute(
  state: AppState,
  popId: string,
  plate: string,
  pon: string
): Cable[] {
  const route: Cable[] = [];
  
  // Find all cables that belong to this PON
  const ponCables = state.cables.filter(
    cable =>
      cable.fusionProperties?.pop === popId &&
      cable.fusionProperties?.plate === plate &&
      cable.fusionProperties?.pon === pon
  );

  // Sort cables by connection order (from Central outward)
  // This is a simplified version - in production, you'd need graph traversal
  return ponCables;
}

/**
 * OTDR Algorithm: Locate fiber break point
 */
export function locateBreakPoint(
  state: AppState,
  popId: string,
  plate: string,
  pon: string,
  measuredDistanceMeters: number,
  marginErrorMeters: number = 3
): {
  estimatedPoint: { latitude: number; longitude: number } | null;
  affectedRoute: string[];
  calculatedDistance: number;
  breakSegment?: {
    cableId: string;
    segmentIndex: number;
    distanceIntoSegment: number;
  };
} {
  const route = buildRoute(state, popId, plate, pon);
  const affectedRoute: string[] = [];
  let accumulatedDistance = 0;
  let estimatedPoint: { latitude: number; longitude: number } | null = null;
  let breakSegment: any = undefined;

  // Traverse the route and accumulate distances
  for (const cable of route) {
    affectedRoute.push(cable.id);

    // Get origin coordinates
    const originCoords = getElementCoordinates(state, cable.originType, cable.originId);
    if (!originCoords) continue;

    // Add technical reserve at origin
    const originReserve = getTechnicalReserve(state, cable.originType, cable.originId);
    accumulatedDistance += originReserve;

    // Check if break is in the reserve
    if (accumulatedDistance >= measuredDistanceMeters) {
      estimatedPoint = originCoords;
      break;
    }

    // Calculate cable distance
    const cableDistance = calculatePolylineDistance(cable.geometry);
    
    // Check if break is in this cable segment
    if (accumulatedDistance + cableDistance >= measuredDistanceMeters) {
      const distanceIntoSegment = measuredDistanceMeters - accumulatedDistance;
      const ratio = distanceIntoSegment / cableDistance;

      // Find the specific segment in the polyline
      let segmentDistance = 0;
      for (let i = 0; i < cable.geometry.length - 1; i++) {
        const [lat1, lon1] = cable.geometry[i];
        const [lat2, lon2] = cable.geometry[i + 1];
        const segDist = calculateDistance(lat1, lon1, lat2, lon2);

        if (segmentDistance + segDist >= distanceIntoSegment) {
          // Break is in this segment
          const segRatio = (distanceIntoSegment - segmentDistance) / segDist;
          estimatedPoint = {
            latitude: lat1 + (lat2 - lat1) * segRatio,
            longitude: lon1 + (lon2 - lon1) * segRatio,
          };
          breakSegment = {
            cableId: cable.id,
            segmentIndex: i,
            distanceIntoSegment: distanceIntoSegment - segmentDistance,
          };
          break;
        }
        segmentDistance += segDist;
      }
      break;
    }

    accumulatedDistance += cableDistance;

    // Add technical reserve at destination
    const destReserve = getTechnicalReserve(state, cable.destinationType, cable.destinationId);
    accumulatedDistance += destReserve;

    // Check if break is in destination reserve
    if (accumulatedDistance >= measuredDistanceMeters) {
      const destCoords = getElementCoordinates(state, cable.destinationType, cable.destinationId);
      if (destCoords) {
        estimatedPoint = destCoords;
      }
      break;
    }
  }

  return {
    estimatedPoint,
    affectedRoute,
    calculatedDistance: accumulatedDistance,
    breakSegment,
  };
}

/**
 * Interpolate point along a line segment
 */
export function interpolatePoint(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  ratio: number
): { latitude: number; longitude: number } {
  return {
    latitude: lat1 + (lat2 - lat1) * ratio,
    longitude: lon1 + (lon2 - lon1) * ratio,
  };
}
