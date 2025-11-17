// Fiber color standards
export type FiberColor = 
  | 'azul' | 'laranja' | 'verde' | 'marrom' | 'cinza' 
  | 'branco' | 'vermelho' | 'preto' | 'rosa' | 'amarelo' 
  | 'aqua' | 'violeta';

export const FIBER_COLORS: FiberColor[] = [
  'azul', 'laranja', 'verde', 'marrom', 'cinza', 
  'branco', 'vermelho', 'preto', 'rosa', 'amarelo', 
  'aqua', 'violeta'
];

export const FIBER_COLOR_HEX: Record<FiberColor, string> = {
  azul: '#3b82f6',
  laranja: '#f97316',
  verde: '#10b981',
  marrom: '#92400e',
  cinza: '#6b7280',
  branco: '#f3f4f6',
  vermelho: '#ef4444',
  preto: '#1f2937',
  rosa: '#ec4899',
  amarelo: '#eab308',
  aqua: '#06b6d4',
  violeta: '#8b5cf6'
};

// Splitter types
export type SplitterType = '1x2' | '1x3' | '1x4' | '1x5' | '1x8' | '1x16' | '1x24';

export interface Splitter {
  id: string;
  type: SplitterType;
  children?: Splitter[];
  occupiedPorts: number;
}

// Fusion (fiber connection)
export interface Fusion {
  id: string;
  inputTube?: string;
  inputColor: FiberColor;
  outputTube?: string;
  outputColor: FiberColor;
  destinationType?: 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto';
  destinationId?: string;
  observation?: string;
}

// Central Óptica (Origem da Fibra) - formerly POP
export interface CentralOptica {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  description?: string;
  plates: string[];
  ponsPerPlate: Record<string, string[]>;
  outputTubes: number;
  outputFibers: number;
  capacity: number;
  availablePorts: number;
}

// Caixa de Emenda (Caixa de Fusão) - formerly CEO
export interface CaixaEmenda {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  popOrigin: string; // Central Óptica ID
  plateOrigin?: string;
  inputs: Array<{
    tube: string;
    color: FiberColor;
    fiberCount: number;
  }>;
  outputs: Array<{
    tube: string;
    color: FiberColor;
    fiberCount: number;
  }>;
  fusions: Fusion[];
  technicalReserveMeters?: number;
  leftoverColors: FiberColor[];
  observations?: string;
}

// Caixa Terminação de Derivação (Caixa de Passagem) - formerly CTO Derivação
export interface CaixaTerminacaoDerivacao {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  popOrigin: string;
  ceoOrigin?: string;
  plate?: string;
  pon?: string;
  fusions: Fusion[];
  splitters: Splitter[];
  technicalReserveMeters?: number;
  leftoverColors: FiberColor[];
  observations?: string;
}

// Caixa Terminação Óptica (Caixa de Atendimento) - formerly CTO Comum
export interface CaixaTerminacaoOptica {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  derivationOrigin: string; // CTO Deriv ID
  popOrigin: string;
  plate?: string;
  pon?: string;
  finalFiberColor?: FiberColor;
  splitter?: Splitter;
  availablePorts: number;
  technicalReserveMeters?: number;
  observations?: string;
}

// PTO (Ponto Terminal Óptico / Ponto de Prédio)
export interface PTO {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  internalStructure: boolean;
  internalSplitters?: Splitter[];
  technicalReserveMeters?: number;
  observations?: string;
}

// Cable/Route (drawn line)
export interface Cable {
  id: string;
  originType: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto';
  originId: string;
  destinationType: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto';
  destinationId: string;
  geometry: [number, number][]; // polyline coordinates
  defaultColor: string; // '#000000' for black
  fusionProperties?: {
    pop: string;
    plate?: string;
    pon?: string;
    fusionString: string; // e.g., 'vermelho->verde'
    reserveMeters?: number;
  };
  metadata?: {
    createdBy?: string;
    timestamp?: string;
  };
}

// OTDR Log
export interface OTDRLog {
  id: string;
  popId: string;
  plate: string;
  pon: string;
  measuredDistanceMeters: number;
  user: string;
  timestamp: string;
  estimatedPoint?: {
    latitude: number;
    longitude: number;
  };
  marginErrorMeters: number;
  affectedRoute?: string[];
}

// View modes
export type ViewMode = 'normal' | 'route' | 'otdr';

// Filter options
export interface FilterOptions {
  pop?: string;
  plate?: string;
  pon?: string;
  color?: FiberColor;
  elementType?: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto';
  hasReserve?: boolean;
  hasSplitter?: boolean;
}

// Application state
export interface AppState {
  centrais: CentralOptica[];
  caixasEmenda: CaixaEmenda[];
  caixasDerivacao: CaixaTerminacaoDerivacao[];
  caixasOpticas: CaixaTerminacaoOptica[];
  ptos: PTO[];
  cables: Cable[];
  otdrLogs: OTDRLog[];
  viewMode: ViewMode;
  filters: FilterOptions;
  selectedElement?: {
    type: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto' | 'cable';
    id: string;
  };
}
