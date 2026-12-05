# TecnoFix Dolores v2

Sistema web para un taller de reparación de celulares, laptops y tablets en Dolores Hidalgo, Guanajuato. Controla cada equipo desde que llega al mostrador hasta que se entrega: recepción, diagnóstico, cotización, aprobación del cliente, reparación, cobro, garantía y calificación, con un portal para que el cliente siga su orden desde el celular.

Proyecto de la materia **Infraestructura de Aplicaciones Web** (grupo GTI174, UTNG), con el profesor Eric Domenzain Morales.

Esta versión se construye desde cero con **agentes de OpenCode**: cada agente se encarga de una parte del sistema y un orquestador coordina el trabajo por fases.

## Equipo

| Integrante | Área |
|---|---|
| Cristian Jassiel Hernández Arvizu | Backend: plataforma (arquitectura, base de datos, QA y seguridad, despliegue) |
| Bryan Rodriguez Martinez | Backend: funcionalidades (autenticación, flujo de órdenes, catálogos, reportes) |
| Joseph Guadalupe Leon Ortiz | Frontend |
| Jose Daniel Moya Vargas | Frontend |

## Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Django 5.2 + Django REST Framework |
| Base de datos | PostgreSQL 16 |
| Frontend | React + Vite + Tailwind CSS |
| Despliegue | Contenedores (Podman o Docker), Nginx |
| Agentes | OpenCode |

## Documentación

| Documento | Contenido |
|---|---|
| [Documento técnico del backend](docs/backend/documento-tecnico.md) | API, modelo de datos, flujo de órdenes, permisos, seguridad, pruebas, despliegue y fichas de los agentes del backend |
| [Documento del proyecto del frontend](docs/frontend/documento-proyecto.md) | Pantallas, formularios, listados, dirección visual y agentes del frontend |
| [Reglas de los agentes](AGENTS.md) | Reglas comunes que siguen todos los agentes |

Los agentes están en `.opencode/agents/`.

## Estado

En construcción. Fase actual: preparación de los agentes del backend.

Las instrucciones para levantar el sistema se agregan cuando exista la primera versión que se pueda ejecutar.