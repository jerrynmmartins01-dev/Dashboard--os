import { useState } from 'react';
import { Search, Plus, Filter, Download, Upload, FileText, Map as MapIcon } from 'lucide-react';
import { AppState, FilterOptions } from '../types';

interface SidebarProps {
  state: AppState;
  onAddElement: (type: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto') => void;
  onDrawCable: () => void;
  onFilterChange: (filters: FilterOptions) => void;
  onExport: (format: 'geojson' | 'csv' | 'report') => void;
  onImport: () => void;
  onViewModeChange: (mode: 'normal' | 'route' | 'otdr') => void;
  onCitySearch: (city: string) => void;
}

export default function Sidebar({
  state,
  onAddElement,
  onDrawCable,
  onFilterChange,
  onExport,
  onImport,
  onViewModeChange,
  onCitySearch,
}: SidebarProps) {
  const [searchCity, setSearchCity] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [localFilters, setLocalFilters] = useState<FilterOptions>({});

  const handleCitySearch = () => {
    if (searchCity.trim()) {
      onCitySearch(searchCity);
    }
  };

  const handleFilterApply = () => {
    onFilterChange(localFilters);
    setShowFilters(false);
  };

  const handleFilterClear = () => {
    setLocalFilters({});
    onFilterChange({});
  };

  return (
    <div className="w-80 h-full glass-dark p-4 flex flex-col gap-4 custom-scrollbar overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <MapIcon className="w-6 h-6 text-blue-400" />
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
          Mapeamento FTTH
        </h1>
      </div>

      {/* City Search */}
      <div className="panel">
        <label className="text-sm text-slate-300 mb-2 block">Buscar Cidade</label>
        <div className="flex gap-2">
          <input
            type="text"
            className="input flex-1"
            placeholder="Ex: Ubá, MG"
            value={searchCity}
            onChange={(e) => setSearchCity(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleCitySearch()}
          />
          <button onClick={handleCitySearch} className="btn-icon">
            <Search className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Add Elements */}
      <div className="panel">
        <h3 className="text-sm font-semibold mb-3 text-slate-300">Adicionar Elementos</h3>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => onAddElement('central')}
            className="btn-secondary text-sm justify-start"
          >
            <Plus className="w-4 h-4 mr-2" />
            Central Óptica
          </button>
          <button
            onClick={() => onAddElement('ceo')}
            className="btn-secondary text-sm justify-start"
          >
            <Plus className="w-4 h-4 mr-2" />
            Caixa de Emenda
          </button>
          <button
            onClick={() => onAddElement('cto_deriv')}
            className="btn-secondary text-sm justify-start"
          >
            <Plus className="w-4 h-4 mr-2" />
            Caixa de Derivação
          </button>
          <button
            onClick={() => onAddElement('cto_comum')}
            className="btn-secondary text-sm justify-start"
          >
            <Plus className="w-4 h-4 mr-2" />
            Caixa Óptica
          </button>
          <button
            onClick={() => onAddElement('pto')}
            className="btn-secondary text-sm justify-start"
          >
            <Plus className="w-4 h-4 mr-2" />
            PTO
          </button>
          <button
            onClick={onDrawCable}
            className="btn-primary text-sm justify-start mt-2"
          >
            <Plus className="w-4 h-4 mr-2" />
            Desenhar Cabo
          </button>
        </div>
      </div>

      {/* View Mode */}
      <div className="panel">
        <h3 className="text-sm font-semibold mb-3 text-slate-300">Modo de Visualização</h3>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => onViewModeChange('normal')}
            className={`btn-secondary text-sm ${state.viewMode === 'normal' ? 'bg-blue-600' : ''}`}
          >
            Modo Normal (Preto)
          </button>
          <button
            onClick={() => onViewModeChange('route')}
            className={`btn-secondary text-sm ${state.viewMode === 'route' ? 'bg-blue-600' : ''}`}
          >
            Ver Rota (Colorido)
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="panel">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-300">Filtros</h3>
          <button onClick={() => setShowFilters(!showFilters)} className="btn-icon">
            <Filter className="w-4 h-4" />
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Central (POP)</label>
              <select
                className="input w-full text-sm"
                value={localFilters.pop || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, pop: e.target.value || undefined })}
              >
                <option value="">Todas</option>
                {state.centrais.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1 block">Placa</label>
              <input
                type="text"
                className="input w-full text-sm"
                placeholder="Ex: Placa 1"
                value={localFilters.plate || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, plate: e.target.value || undefined })}
              />
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1 block">PON</label>
              <input
                type="text"
                className="input w-full text-sm"
                placeholder="Ex: PON 3"
                value={localFilters.pon || ''}
                onChange={(e) => setLocalFilters({ ...localFilters, pon: e.target.value || undefined })}
              />
            </div>

            <div className="flex gap-2">
              <button onClick={handleFilterApply} className="btn-primary text-sm flex-1">
                Aplicar
              </button>
              <button onClick={handleFilterClear} className="btn-secondary text-sm flex-1">
                Limpar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Statistics */}
      <div className="panel">
        <h3 className="text-sm font-semibold mb-3 text-slate-300">Estatísticas</h3>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-blue-500/20 p-2 rounded">
            <div className="text-slate-400">Centrais</div>
            <div className="text-lg font-bold">{state.centrais.length}</div>
          </div>
          <div className="bg-yellow-500/20 p-2 rounded">
            <div className="text-slate-400">Emendas</div>
            <div className="text-lg font-bold">{state.caixasEmenda.length}</div>
          </div>
          <div className="bg-orange-500/20 p-2 rounded">
            <div className="text-slate-400">Derivações</div>
            <div className="text-lg font-bold">{state.caixasDerivacao.length}</div>
          </div>
          <div className="bg-green-500/20 p-2 rounded">
            <div className="text-slate-400">Ópticas</div>
            <div className="text-lg font-bold">{state.caixasOpticas.length}</div>
          </div>
          <div className="bg-cyan-500/20 p-2 rounded">
            <div className="text-slate-400">PTOs</div>
            <div className="text-lg font-bold">{state.ptos.length}</div>
          </div>
          <div className="bg-purple-500/20 p-2 rounded">
            <div className="text-slate-400">Cabos</div>
            <div className="text-lg font-bold">{state.cables.length}</div>
          </div>
        </div>
      </div>

      {/* Export/Import */}
      <div className="panel">
        <h3 className="text-sm font-semibold mb-3 text-slate-300">Exportar/Importar</h3>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => onExport('geojson')}
            className="btn-secondary text-sm justify-start"
          >
            <Download className="w-4 h-4 mr-2" />
            Exportar GeoJSON
          </button>
          <button
            onClick={() => onExport('csv')}
            className="btn-secondary text-sm justify-start"
          >
            <Download className="w-4 h-4 mr-2" />
            Exportar CSV
          </button>
          <button
            onClick={() => onExport('report')}
            className="btn-secondary text-sm justify-start"
          >
            <FileText className="w-4 h-4 mr-2" />
            Gerar Relatório
          </button>
          <button
            onClick={onImport}
            className="btn-secondary text-sm justify-start mt-2"
          >
            <Upload className="w-4 h-4 mr-2" />
            Importar GeoJSON
          </button>
        </div>
      </div>
    </div>
  );
}
