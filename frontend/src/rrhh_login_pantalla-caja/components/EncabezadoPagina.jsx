export default function EncabezadoPagina({ seccion, titulo, descripcion, children }) {
  return (
    <header className="o7-pagina__encabezado">
      <div>
        {seccion && <span className="o7-eyebrow">{seccion}</span>}
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {children && <div className="o7-pagina__acciones">{children}</div>}
    </header>
  );
}