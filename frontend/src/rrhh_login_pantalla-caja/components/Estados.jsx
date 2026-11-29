export function Cargando({ texto = "Cargando..." }) {
  return (
    <div className="o7-estado">
      <span className="o7-spinner" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

export function Vacio({ titulo, texto, children }) {
  return (
    <div className="o7-estado estado--vacio">
      <span className="o7-estado__marca">✦</span>
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

export function ErrorCarga({ texto, onReintentar }) {
  return (
    <div className="o7-estado o7-estado--error">
      <h3>No se pudo cargar la información</h3>
      <p>{texto}</p>
      {onReintentar && (
        <button type="button" className="o7-btn o7-btn--secundario" onClick={onReintentar}>Reintentar</button>
      )}
    </div>
  );
}