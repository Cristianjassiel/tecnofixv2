import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AccesoDashboard, BotonActualizar, rolDeSesion } from "./comun.jsx";

describe("BotonActualizar", () => {
  it("solicita volver a cargar la bitácora al activarse", () => {
    const alActualizar = vi.fn();
    const boton = BotonActualizar({ alActualizar, cargando: false });

    boton.props.onClick();

    expect(alActualizar).toHaveBeenCalledOnce();
    expect(boton.props.children).toBe("Actualizar");
    expect(boton.props.disabled).toBe(false);
  });

  it("se deshabilita y anuncia la carga mientras actualiza", () => {
    const boton = BotonActualizar({ alActualizar: vi.fn(), cargando: true });

    expect(boton.props.disabled).toBe(true);
    expect(boton.props.children).toBe("Actualizando…");
    expect(boton.props["aria-label"]).toBe("Actualizar bitácora");
  });
});

describe("contrato y permisos del Dashboard", () => {
  it("lee el rol desde sesion.usuario.rol y deniega si la sesión no cumple el contrato", () => {
    expect(rolDeSesion({ usuario: { rol: "administrador" } })).toBe("administrador");
    expect(rolDeSesion({ rol: "administrador" })).toBeNull();
    const html = renderToStaticMarkup(<AccesoDashboard sesion={{ rol: "administrador", permisos: ["dashboard:ver"] }} permiso="dashboard:ver" roles={["administrador"]}><p>Privado</p></AccesoDashboard>);
    expect(html).toContain("Acceso no disponible");
    expect(html).not.toContain("Privado");
  });

  it("muestra contenido solo con rol y permiso documentados", () => {
    const html = renderToStaticMarkup(<AccesoDashboard sesion={{ usuario: { rol: "administrador" }, permisos: ["dashboard:ver"] }} permiso="dashboard:ver" roles={["administrador"]}><p>Permitido</p></AccesoDashboard>);
    expect(html).toContain("Permitido");
  });
});
