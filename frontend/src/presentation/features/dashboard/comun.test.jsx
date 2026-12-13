import { describe, expect, it, vi } from "vitest";
import { BotonActualizar } from "./comun.jsx";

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
