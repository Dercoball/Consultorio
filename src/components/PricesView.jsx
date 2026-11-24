import React, { useState } from 'react';
import { Plus, Search, Edit3, Trash2, Check, X, AlertCircle } from 'lucide-react';

const money = (n) =>
  '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const REQUIRES = {
  'Hospitalización': 'Cama o habitación',
  'Cirugía': 'Quirófano y recuperación',
  'Consulta': 'Consultorio',
  'Urgencias': 'Triage inmediato',
};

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
  const [doctorFee, setDoctorFee] = useState('');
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
    setDoctorFee('');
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
    setDoctorFee(srv.doctor_fee ?? '');
    setDescription(srv.description || '');
    setError('');
    setIsModalOpen(true);
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Escribe el nombre del servicio.');
      return;
    }
    if (!price || Number(price) < 0) {
      setError('Escribe un precio válido, mayor o igual a 0.');
      return;
    }
    if (Number(doctorFee) < 0) {
      setError('El honorario del médico no puede ser negativo.');
      return;
    }

    const payload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      category: category,
      price: Number(price),
      doctor_fee: Number(doctorFee) || 0,
      description: description.trim(),
      is_active: true
    };

    if (editingService) {
      const res = await onUpdateService(editingService.id, payload);
      if (res && !res.success) setError(res.error || 'No se pudo guardar la tarifa.');
      else setIsModalOpen(false);
    } else {
      const res = await onSaveService(payload);
      if (res && !res.success) setError(res.error || 'No se pudo registrar el servicio.');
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

  const totalCount = services.length;
  const countFor = (cat) => services.filter(s => s.category === cat).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Tarifas</h1>
          <p className="page-summary"><strong>{totalCount}</strong> servicios, precios en pesos (MXN)</p>
        </div>
        <div className="page-actions">
          <div className="input-icon search">
            <Search size={14} />
            <input
              type="search"
              placeholder="Servicio o código"
              className="form-input sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar servicio"
            />
          </div>
          <button className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={15} />
            Nueva tarifa
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="panel-bar">
          <label className="inline-field">
            Categoría
            <select
              className="form-select sm"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>
                  {cat === 'todas' ? 'Todas' : cat} ({cat === 'todas' ? totalCount : countFor(cat)})
                </option>
              ))}
            </select>
          </label>
          <span className="muted">Clic en un precio para cambiarlo</span>
        </div>

        <div className="table-scroll">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Código</th>
                <th>Servicio</th>
                <th>Categoría</th>
                <th>Requiere</th>
                <th className="right">Precio al paciente</th>
                <th className="right">Honorario médico</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty">
                    <strong>Ninguna tarifa coincide</strong>
                    Cambia la categoría o la búsqueda, o crea una tarifa nueva.
                  </td>
                </tr>
              ) : (
                filteredServices.map(srv => {
                  const isEditingThis = inlineEditingId === srv.id;
                  return (
                    <tr key={srv.id} className="row">
                      <td className="shrink num muted st-b st-late" data-label="Código">{srv.code}</td>
                      <td className="st-main">
                        <span className="cell-main">{srv.name}</span>
                        {srv.description && <span className="cell-sub">{srv.description}</span>}
                      </td>
                      <td className="shrink st-a" data-label="Categoría">{srv.category}</td>
                      <td className="muted nowrap st-b" data-label="Requiere">{REQUIRES[srv.category] || 'N/A'}</td>
                      <td className="shrink right st-aside">
                        {isEditingThis ? (
                          <div className="price-edit">
                            <input
                              type="number"
                              className="form-input sm"
                              value={inlinePrice}
                              onChange={(e) => setInlinePrice(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveInlineEdit(srv.id);
                                if (e.key === 'Escape') setInlineEditingId(null);
                              }}
                              aria-label={`Precio de ${srv.name}`}
                              autoFocus
                            />
                            <button
                              className="btn-icon confirm"
                              onClick={() => handleSaveInlineEdit(srv.id)}
                              title="Guardar precio"
                              aria-label="Guardar precio"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              className="btn-icon"
                              onClick={() => setInlineEditingId(null)}
                              title="Cancelar"
                              aria-label="Cancelar"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="price-btn"
                            onClick={() => handleStartInlineEdit(srv)}
                            title="Cambiar precio"
                          >
                            <span className="cell-money">{money(srv.price)}</span>
                          </button>
                        )}
                      </td>
                      <td className="shrink right st-a" data-label="Honorario médico">
                        {Number(srv.doctor_fee) > 0
                          ? <span className="cell-money">{money(srv.doctor_fee)}</span>
                          : <span className="fee-missing">Sin capturar</span>}
                      </td>
                      <td className="shrink right st-end st-late">
                        <div className="cell-actions">
                          <button
                            className="btn-icon"
                            title="Editar servicio"
                            aria-label="Editar servicio"
                            onClick={() => handleOpenEdit(srv)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            className="btn-icon danger"
                            title="Eliminar tarifa"
                            aria-label="Eliminar tarifa"
                            onClick={() => {
                              if (window.confirm(`¿Deseas eliminar la tarifa "${srv.name}"?`)) {
                                onDeleteService(srv.id);
                              }
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal de Crear / Editar Tarifa */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="price-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title" id="price-modal-title">
                  {editingService ? 'Editar tarifa' : 'Nueva tarifa'}
                </h2>
                {editingService && <p className="modal-sub num">{editingService.code}</p>}
              </div>
              <button className="btn-icon" onClick={() => setIsModalOpen(false)} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleModalSubmit}>
              <div className="modal-body">
                {error && (
                  <div className="alert alert-danger" role="alert">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="srv-code">Código</label>
                    <input
                      id="srv-code"
                      type="text"
                      className="form-input num"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="SRV-CON-01"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="srv-cat">Categoría</label>
                    <select
                      id="srv-cat"
                      className="form-select"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="Consulta">Consulta externa</option>
                      <option value="Hospitalización">Hospitalización (día/cama)</option>
                      <option value="Cirugía">Cirugía (mayor/menor)</option>
                      <option value="Urgencias">Urgencias</option>
                      <option value="Estudio">Estudios y laboratorio</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="srv-name">Nombre del servicio</label>
                  <input
                    id="srv-name"
                    type="text"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Apendicectomía laparoscópica"
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="srv-price">Precio al paciente (MXN)</label>
                    <input
                      id="srv-price"
                      type="number"
                      step="0.01"
                      className="form-input num"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="500.00"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="srv-fee">Honorario del médico (MXN)</label>
                    <input
                      id="srv-fee"
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-input num"
                      value={doctorFee}
                      onChange={(e) => setDoctorFee(e.target.value)}
                      placeholder="250.00"
                    />
                  </div>
                </div>
                <p className="form-hint">El honorario es fijo por servicio. Se copia a cada admisión al registrarla, así que cambiarlo no altera semanas anteriores.</p>

                <div className="form-group">
                  <label className="form-label" htmlFor="srv-desc">Qué incluye</label>
                  <textarea
                    id="srv-desc"
                    className="form-textarea"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Honorarios, 2 h de quirófano y estancia en recuperación"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setIsModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Guardar tarifa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
