import React from 'react';

/** Si algo truena, se dice qué hacer en lugar de dejar la pantalla en blanco. */
export default class LimiteError extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error, info) { console.error('Error en la app:', error, info?.componentStack); }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="abriendo" role="alert">
        <h1>Algo falló en la app</h1>
        <p>Lo que ya guardaste no se perdió. Toca Recargar; si vuelve a pasar, manda captura de esta pantalla.</p>
        <p><button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Recargar</button></p>
        <p className="muted">{String(this.state.error?.message || this.state.error)}</p>
      </main>
    );
  }
}
