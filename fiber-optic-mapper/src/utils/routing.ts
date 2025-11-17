import { Cable, Fusion, FiberColor, FIBER_COLOR_HEX, AppState } from '../types';

/**
 * Trace fiber color through fusions
 */
export function traceFiberColor(
  state: AppState,
  startColor: FiberColor,
  fromElementType: string,
  fromElementId: string,
  toElementType: string,
  toElementId: string
): FiberColor {
  let currentColor = startColor;

  // Check if there's a fusion at the origin element
  if (fromElementType === 'ceo') {
    const ceo = state.caixasEmenda.find(c => c.id === fromElementId);
    if (ceo) {
      const fusion = ceo.fusions.find(f => f.inputColor === currentColor);
      if (fusion) {
        currentColor = fusion.outputColor;
      }
    }
  } else if (fromElementType === 'cto_deriv') {
    const deriv = state.caixasDerivacao.find(c => c.id === fromElementId);
    if (deriv) {
      const fusion = deriv.fusions.find(f => f.inputColor === currentColor);
      if (fusion) {
        currentColor = fusion.outputColor;
      }
    }
  }

  return currentColor;
}

/**
 * Get color for a cable based on fusion logic
 */
export function getCableColor(
  state: AppState,
  cable: Cable,
  viewMode: 'normal' | 'route' | 'otdr',
  filters: any
): string {
  // In normal mode, always show black
  if (viewMode === 'normal') {
    return '#000000';
  }

  // If no fusion properties, show black
  if (!cable.fusionProperties) {
    return '#000000';
  }

  // Check if cable matches current filters
  const matchesFilter =
    (!filters.pop || cable.fusionProperties.pop === filters.pop) &&
    (!filters.plate || cable.fusionProperties.plate === filters.plate) &&
    (!filters.pon || cable.fusionProperties.pon === filters.pon);

  if (!matchesFilter) {
    return '#000000'; // Show black if doesn't match filter
  }

  // Parse fusion string (e.g., "vermelho->verde")
  const fusionString = cable.fusionProperties.fusionString;
  if (!fusionString) {
    return '#000000';
  }

  const parts = fusionString.split('->');
  if (parts.length < 2) {
    return '#000000';
  }

  // Use the output color (after fusion)
  const outputColor = parts[parts.length - 1].trim() as FiberColor;
  return FIBER_COLOR_HEX[outputColor] || '#000000';
}

/**
 * Build complete route path for a PON
 */
export function buildRoutePath(
  state: AppState,
  popId: string,
  plate?: string,
  pon?: string
): {
  cables: Cable[];
  colors: string[];
  totalDistance: number;
} {
  const cables: Cable[] = [];
  const colors: string[] = [];
  let totalDistance = 0;

  // Find all cables for this route
  const routeCables = state.cables.filter(cable => {
    if (!cable.fusionProperties) return false;
    if (cable.fusionProperties.pop !== popId) return false;
    if (plate && cable.fusionProperties.plate !== plate) return false;
    if (pon && cable.fusionProperties.pon !== pon) return false;
    return true;
  });

  // Sort cables by connection order (simplified - would need graph traversal in production)
  for (const cable of routeCables) {
    cables.push(cable);
    
    // Get color from fusion
    const fusionString = cable.fusionProperties?.fusionString || '';
    const parts = fusionString.split('->');
    const outputColor = parts[parts.length - 1]?.trim() as FiberColor;
    colors.push(FIBER_COLOR_HEX[outputColor] || '#000000');

    // Calculate distance
    let cableDistance = 0;
    for (let i = 0; i < cable.geometry.length - 1; i++) {
      const [lat1, lon1] = cable.geometry[i];
      const [lat2, lon2] = cable.geometry[i + 1];
      const R = 6371000;
      const φ1 = (lat1 * Math.PI) / 180;
      const φ2 = (lat2 * Math.PI) / 180;
      const Δφ = ((lat2 - lat1) * Math.PI) / 180;
      const Δλ = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      cableDistance += R * c;
    }
    totalDistance += cableDistance;
  }

  return { cables, colors, totalDistance };
}

/**
 * Generate fusion string from input and output colors
 */
export function generateFusionString(inputColor: FiberColor, outputColor: FiberColor): string {
  return `${inputColor}->${outputColor}`;
}

/**
 * Parse fusion string to get input and output colors
 */
export function parseFusionString(fusionString: string): {
  inputColor: FiberColor | null;
  outputColor: FiberColor | null;
} {
  const parts = fusionString.split('->').map(s => s.trim());
  return {
    inputColor: (parts[0] as FiberColor) || null,
    outputColor: (parts[1] as FiberColor) || null,
  };
}

/**
 * Get all PONs for a specific POP and Plate
 */
export function getPONsForPlate(state: AppState, popId: string, plate: string): string[] {
  const central = state.centrais.find(c => c.id === popId);
  if (!central) return [];
  return central.ponsPerPlate[plate] || [];
}

/**
 * Get all elements connected to a PON
 */
export function getElementsForPON(
  state: AppState,
  popId: string,
  plate: string,
  pon: string
): {
  ceos: string[];
  derivacoes: string[];
  opticas: string[];
  ptos: string[];
} {
  const ceos: string[] = [];
  const derivacoes: string[] = [];
  const opticas: string[] = [];
  const ptos: string[] = [];

  // Find all cables for this PON
  const ponCables = state.cables.filter(
    cable =>
      cable.fusionProperties?.pop === popId &&
      cable.fusionProperties?.plate === plate &&
      cable.fusionProperties?.pon === pon
  );

  // Extract unique element IDs
  ponCables.forEach(cable => {
    if (cable.originType === 'ceo' && !ceos.includes(cable.originId)) {
      ceos.push(cable.originId);
    }
    if (cable.destinationType === 'ceo' && !ceos.includes(cable.destinationId)) {
      ceos.push(cable.destinationId);
    }
    if (cable.originType === 'cto_deriv' && !derivacoes.includes(cable.originId)) {
      derivacoes.push(cable.originId);
    }
    if (cable.destinationType === 'cto_deriv' && !derivacoes.includes(cable.destinationId)) {
      derivacoes.push(cable.destinationId);
    }
    if (cable.originType === 'cto_comum' && !opticas.includes(cable.originId)) {
      opticas.push(cable.originId);
    }
    if (cable.destinationType === 'cto_comum' && !opticas.includes(cable.destinationId)) {
      opticas.push(cable.destinationId);
    }
    if (cable.originType === 'pto' && !ptos.includes(cable.originId)) {
      ptos.push(cable.originId);
    }
    if (cable.destinationType === 'pto' && !ptos.includes(cable.destinationId)) {
      ptos.push(cable.destinationId);
    }
  });

  return { ceos, derivacoes, opticas, ptos };
}
