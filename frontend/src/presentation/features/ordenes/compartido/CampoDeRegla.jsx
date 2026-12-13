// Dibuja un campo de la sección 6 con el componente de Diseño UI que le toca.
// Dueño: front-flujo-ordenes.
//
// No es un componente base: solo traduce la definición del arquitecto (control,
// etiqueta, límites, ayuda, placeholder) a los componentes publicados por Diseño UI
// (CampoTexto, AreaTexto, Selector, GrupoOpciones, Estrellas, GrupoCasillas,
// CampoArchivo).
//
//   <CampoDeRegla formulario={forma} definicion={campoDe(FORMULARIO_COTIZAR, "costoRefaccion")} />
// «forma» es lo que devuelve useFormularioDeRegla. «opciones» reemplaza las de la
// definición cuando vienen de la API (técnicos, accesorios).

import {
  AreaTexto,
  CampoArchivo,
  CampoTexto,
  Estrellas,
  GrupoCasillas,
  GrupoOpciones,
  Selector,
} from "../../../components/ui/index.js";
import { esObligatorio } from "../../../../domain/rules/validar.js";

const TIPO_DE_ENTRADA = { texto: "text", correo: "email", contrasena: "password" };

export default function CampoDeRegla({ forma, definicion, opciones, deshabilitado = false, ...extra }) {
  const { campo, control, etiqueta, placeholder, ayuda, maximo, minimo } = definicion;
  const valor = forma.valores[campo];
  const error = forma.errores[campo];
  const obligatorio = esObligatorio(definicion, forma.valores);
  const listaDeOpciones = opciones ?? definicion.opciones?.map((opcion) => ({ valor: opcion, etiqueta: opcion })) ?? [];

  const comunes = {
    etiqueta,
    obligatorio,
    ayuda: extra.ayuda ?? ayuda,
    error,
    disabled: deshabilitado,
  };

  switch (control) {
    case "area":
      return (
        <AreaTexto
          {...comunes}
          name={campo}
          value={valor ?? ""}
          maxLength={maximo}
          placeholder={placeholder}
          onChange={(evento) => forma.cambiar(campo, evento.target.value)}
          onBlur={() => forma.salir(campo)}
        />
      );

    case "numero":
      return (
        <CampoTexto
          {...comunes}
          name={campo}
          tipo="text"
          inputMode="decimal"
          prefijo={definicion.prefijo}
          value={valor ?? ""}
          placeholder={placeholder}
          onChange={(evento) => forma.cambiar(campo, evento.target.value)}
          onBlur={() => forma.salir(campo)}
        />
      );

    case "fecha":
      return (
        <CampoTexto
          {...comunes}
          name={campo}
          tipo="date"
          min={minimo === "hoy" ? forma.hoy : undefined}
          max={maximo === "hoy" ? forma.hoy : undefined}
          value={valor ?? ""}
          onChange={(evento) => forma.cambiar(campo, evento.target.value)}
          onBlur={() => forma.salir(campo)}
        />
      );

    case "opciones":
      if (definicion.estrellas) {
        // 6.18: la puntuación se dibuja como estrellas (radios de 44 px).
        return (
          <Estrellas
            leyenda={etiqueta}
            nombre={campo}
            valor={valor === "" || valor === null || valor === undefined ? undefined : Number(valor)}
            alCambiar={(nuevo) => forma.cambiar(campo, nuevo)}
            obligatorio={obligatorio}
            ayuda={comunes.ayuda}
            error={error}
            disabled={deshabilitado}
          />
        );
      }
      return (
        <GrupoOpciones
          leyenda={etiqueta}
          nombre={campo}
          opciones={listaDeOpciones}
          valor={valor ?? ""}
          alCambiar={(nuevo) => {
            forma.cambiar(campo, nuevo);
          }}
          obligatorio={obligatorio}
          ayuda={comunes.ayuda}
          error={error}
          disabled={deshabilitado}
        />
      );

    case "selector":
      return (
        <Selector
          {...comunes}
          name={campo}
          opciones={listaDeOpciones}
          textoVacio={placeholder ?? "Selecciona una opción"}
          value={valor === null || valor === undefined ? "" : String(valor)}
          onChange={(evento) => forma.cambiar(campo, evento.target.value)}
          onBlur={() => forma.salir(campo)}
        />
      );

    case "casilla":
      return (
        <GrupoCasillas
          leyenda={etiqueta}
          nombre={campo}
          opciones={listaDeOpciones}
          valores={Array.isArray(valor) ? valor : []}
          alCambiar={(nuevos) => forma.cambiar(campo, nuevos)}
          obligatorio={obligatorio}
          ayuda={comunes.ayuda}
          error={error}
        />
      );

    case "archivo":
      return (
        <CampoArchivo
          etiqueta={etiqueta}
          nombre={campo}
          valor={valor ?? null}
          alCambiar={(archivo) => {
            forma.cambiar(campo, archivo);
            // Elegir un archivo es «salir» del campo: se valida de inmediato
            // (peso y formato, 6.16).
            forma.salir(campo);
          }}
          aceptar={definicion.accept}
          tamanoMaximo={maximo}
          obligatorio={obligatorio}
          ayuda={comunes.ayuda}
          error={error}
          captura={extra.captura}
          disabled={deshabilitado}
        />
      );

    default:
      return (
        <CampoTexto
          {...comunes}
          name={campo}
          tipo={definicion.busqueda ? "search" : (TIPO_DE_ENTRADA[control] ?? "text")}
          inputMode={definicion.inputMode}
          autoComplete={definicion.autocomplete}
          maxLength={maximo}
          value={valor ?? ""}
          placeholder={placeholder}
          onChange={(evento) => forma.cambiar(campo, evento.target.value)}
          onBlur={() => forma.salir(campo)}
        />
      );
  }
}
