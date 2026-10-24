import React, { useState } from 'react';
import { 
  DollarSign, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Tag, 
  Layers, 
  TrendingUp, 
  FileText,
  Save,
  AlertCircle
} from 'lucide-react';

export default function PricesView({ 
  services, 
  onSaveService, 
  onUpdateService, 
  onDeleteService 
}) {
  const [categoryFilter, setCategoryFilter] = useState('todas');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Estado para el modal de nuevo/editar servicio
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  
  // Campos del formulario
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Consulta');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  // Edición rápida de precio en línea
  const [inlineEditingId, setInlineEditingId] = useState(null);
  const [inlinePrice, setInlinePrice] = useState('');

  const categories = ['todas', 'Consulta', 'Hospitalización', 'Cirugía', 'Urgencias', 'Estudio'];

  const handleOpenCreate = () => {
    setEditingService(null);
    setCode(`SRV-${category.slice(0, 3).toUpperCase()}-${String(services.length + 1).padStart(2, '0')}`);
    setName('');
    setCategory('Consulta');
    setPrice('');
    setDescription('');
    setError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (srv) => {
    setEditingService(srv);
    setCode(srv.code);
    setName(srv.name);
    setCategory(srv.category);
    setPrice(srv.price);
    setDescription(srv.description || '');
    setError('');
    setIsModalOpen(true);
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('El nombre del servicio es obligatorio.');
      return;
    }
    if (!price || Number(price) < 0) {
      setError('El precio debe ser un número válido.');
      return;
    }

    const payload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      category: category,
      price: Number(price),
      description: description.trim(),
      is_active: true
    };

    if (editingService) {
      const res = await onUpdateService(editingService.id, payload);
      if (res && !res.success) setError(res.error || 'Error al actualizar');
      else setIsModalOpen(false);
    } else {
      const res = await onSaveService(payload);
      if (res && !res.success) setError(res.error || 'Error al registrar servicio');
      else setIsModalOpen(false);
    }
  };

  const handleStartInlineEdit = (srv) => {
    setInlineEditingId(srv.id);
    setInlinePrice(srv.price);
  };

  const handleSaveInlineEdit = async (srvId) => {
    if (inlinePrice && Number(inlinePrice) >= 0) {
      await onUpdateService(srvId, { price: Number(inlinePrice) });
    }
    setInlineEditingId(null);
  };

  // Filtrado
  const filteredServices = services.filter(s => {
    const matchesCat = categoryFilter === 'todas' || s.category === categoryFilter;
    const query = searchQuery.toLowerCase();
    const matchesQuery = s.name?.toLowerCase().includes(query) || s.code?.toLowerCase().includes(query) || s.description?.toLowerCase().includes(query);
    return matchesCat && matchesQuery;
  });

  // Métricas
  const totalCount = services.length;
  const avgPrice = totalCount > 0 ? (services.reduce((acc, s) => acc + Number(s.price), 0) / totalCount).toFixed(0) : 0;
  const surgeryCount = services.filter(s => s.category === 'Cirugía').length;
  const hospCount = services.filter(s => s.category === 'Hospitalización').length;

  return (
    <div>
      {/* Resumen de Tarifas */}
      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Servicios Configurados</span>
            <span className="stat-value">{totalCount}</span>
            <span className="stat-subtext">Catálogo activo de la clínica</span>
          </div>
          <div className="stat-icon teal">
            <Layers size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Tarifa Promedio</span>
            <span className="stat-value">${Number(avgPrice).toLocaleString()}</span>
            <span className="stat-subtext">Promedio general del tarifario</span>
          </div>
          <div className="stat-icon emerald">
            <TrendingUp size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Procedimientos Quirúrgicos</span>
            <span className="stat-value">{surgeryCount}</span>
            <span className="stat-subtext">Cirugías programadas y menores</span>
          </div>
          <div className="stat-icon indigo">
            <Tag size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Hospitalización / Camas</span>
            <span className="stat-value">{hospCount}</span>
            <span className="stat-subtext">Tipos de estancia configurados</span>
          </div>
          <div className="stat-icon amber">
            <DollarSign size={22} />
          </div>
        </div>
      </div>

      {/* Barra de Controles y Búsqueda */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '280px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            placeholder="Buscar por servicio, código (ej. SRV-CIR-01)..." 
            className="form-input" 
            style={{ paddingLeft: '44px', width: '100%', height: '46px' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button className="btn-primary" onClick={handleOpenCreate} style={{ height: '46px' }}>
          <Plus size={18} />
          Nueva Tarifa / Servicio
        </button>
      </div>

      {/* Filtros de Categoría */}
      <div className="filter-group" style={{ marginBottom: '20px' }}>
        {categories.map(cat => (
          <button 
            key={cat}
            className={`filter-chip ${categoryFilter === cat ? 'active' : ''}`}
            onClick={() => setCategoryFilter(cat)}
            style={{ textTransform: 'capitalize' }}
          >
            {cat === 'todas' ? `Todos (${totalCount})` : cat}
          </button>
        ))}
      </div>

      {/* Lista de Servicios y Precios */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filteredServices.map(srv => {
          const isEditingThis = inlineEditingId === srv.id;

          let badgeColor = 'rgba(20, 184, 166, 0.15)';
          let badgeTextColor = 'var(--teal-400)';
          if (srv.category === 'Cirugía') {
            badgeColor = 'rgba(99, 102, 241, 0.15)';
            badgeTextColor = '#818cf8';
          } else if (srv.category === 'Hospitalización') {
            badgeColor = 'rgba(245, 158, 11, 0.15)';
            badgeTextColor = '#fbbf24';
          } else if (srv.category === 'Urgencias') {
            badgeColor = 'rgba(239, 68, 68, 0.15)';
            badgeTextColor = '#f87171';
          }

          return (
            <div 
              key={srv.id} 
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '18px 24px',
                display: 'grid',
                gridTemplateColumns: '120px 1.5fr 1fr 180px auto',
                alignItems: 'center',
                gap: '20px',
                backdropFilter: 'blur(8px)',
                transition: 'var(--transition)'
              }}
            >
              {/* Código y Categoría */}
              <div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', fontWeight: 700 }}>
                  {srv.code}
                </span>
                <span 
                  style={{ 
                    display: 'inline-block',
                    padding: '2px 8px', 
                    borderRadius: 'var(--radius-full)', 
                    fontSize: '0.72rem', 
                    fontWeight: 700,
                    background: badgeColor, 
                    color: badgeTextColor,
                    marginTop: '4px'
                  }}
                >
                  {srv.category}
                </span>
              </div>

              {/* Nombre y Descripción */}
              <div>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {srv.name}
                </h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {srv.description || 'Sin descripción detallada.'}
                </p>
              </div>

              {/* Tipo de Admisión Asociada */}
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {srv.category === 'Hospitalización' && 'Requiere asignación de cama/habitación'}
                {srv.category === 'Cirugía' && 'Requiere quirófano y recuperación'}
                {srv.category === 'Consulta' && 'Atención en consultorio médico'}
                {srv.category === 'Urgencias' && 'Admisión y triage inmediato'}
              </div>

              {/* Precio / Tarifa con edición rápida */}
              <div>
                {isEditingThis ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: 'var(--teal-400)', fontWeight: 700 }}>$</span>
                    <input 
                      type="number" 
                      className="form-input" 
                      style={{ width: '100px', padding: '4px 8px', fontSize: '0.9rem' }}
                      value={inlinePrice}
                      onChange={(e) => setInlinePrice(e.target.value)}
                      autoFocus
                    />
                    <button 
                      className="btn-action-icon success" 
                      onClick={() => handleSaveInlineEdit(srv.id)}
                      title="Guardar nuevo precio"
                    >
                      <Check size={14} />
                    </button>
                    <button 
                      className="btn-action-icon" 
                      onClick={() => setInlineEditingId(null)}
                      title="Cancelar"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div 
                    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                    onClick={() => handleStartInlineEdit(srv)}
                    title="Haz clic para editar este precio rápidamente"
                  >
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--teal-400)' }}>
                      ${Number(srv.price).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>MXN</span>
                    <Edit3 size={13} color="var(--text-muted)" />
                  </div>
                )}
              </div>

              {/* Acciones */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
                <button 
                  className="btn-action-icon" 
                  title="Editar servicio completo"
                  onClick={() => handleOpenEdit(srv)}
                >
                  <Edit3 size={16} />
                </button>
                <button 
                  className="btn-action-icon danger" 
                  title="Eliminar tarifa"
                  onClick={() => {
                    if (window.confirm(`¿Deseas eliminar la tarifa "${srv.name}"?`)) {
                      onDeleteService(srv.id);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal de Crear / Editar Tarifa */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="brand-icon-box" style={{ width: '36px', height: '36px' }}>
                  <DollarSign size={20} />
                </div>
                <div>
                  <h3 className="modal-title">
                    {editingService ? 'Editar Tarifa' : 'Configurar Nueva Tarifa'}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Administra los precios de servicios en Clínica Médica El Rosario
                  </p>
                </div>
              </div>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleModalSubmit}>
              <div className="modal-body">
                {error && (
                  <div style={{ 
                    background: 'rgba(239, 68, 68, 0.15)', 
                    border: '1px solid rgba(239, 68, 68, 0.3)', 
                    color: '#f87171', 
                    padding: '10px 14px', 
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.84rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Código del Servicio</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ej. SRV-CON-01"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Categoría Médica</label>
                    <select 
                      className="form-select"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="Consulta">Consulta Externa</option>
                      <option value="Hospitalización">Hospitalización (Día/Cama)</option>
                      <option value="Cirugía">Cirugía (Mayor/Menor)</option>
                      <option value="Urgencias">Atención Urgencias</option>
                      <option value="Estudio">Estudios / Laboratorio</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Nombre del Procedimiento / Servicio *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Cirugía Programada de Apéndice, Día de Hospitalización Suite..."
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Precio al Público ($ MXN) *</label>
                  <input 
                    type="number" 
                    step="0.01"
                    className="form-input" 
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="500.00"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Detalles o Alcance del Servicio</label>
                  <textarea 
                    className="form-textarea" 
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej. Incluye honorarios, derecho de quirófano de 2 horas y estancia en recuperación..."
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  <Save size={16} />
                  Guardar Tarifa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
