export default function Campo({ etiqueta, error, ayuda, children, id }) {
  return (
    <div className={`o7-campo ${error ? "o7-campo--error" : ""}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {error ? <small className="o7-campo__error">{error}</small> : ayuda && <small>{ayuda}</small>}
    </div>
  );
}
