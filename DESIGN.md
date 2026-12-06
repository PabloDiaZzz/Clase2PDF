---
version: 2.0.0
name: Ink & Paper Study Workbench
description: Calm, high-legibility desktop workbench for Clase2PDF (Tauri v2 + React 19 + Tailwind CSS v4).
colors:
  surface: "#F8FAFC"
  surface-elevated: "#FFFFFF"
  border: "#E2E8F0"
  ink: "#0F172A"
  ink-muted: "#475569"
  primary: "#1D4ED8"
  primary-hover: "#1E40AF"
  success: "#059669"
  warning: "#D97706"
  danger: "#DC2626"
  surface-dark: "#0F1419"
  surface-elevated-dark: "#161D26"
  border-dark: "#263140"
  ink-dark: "#E8EEF5"
  ink-muted-dark: "#94A3B8"
  primary-dark: "#3B82F6"
typography:
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.45
rounded:
  none: 0px
  sm: 6px
  md: 8px
  lg: 12px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: 10px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  panel:
    backgroundColor: "{colors.surface-elevated}"
    rounded: "{rounded.lg}"
    padding: 16px
---

# Ink & Paper Study Workbench

## Overview

Clase2PDF convierte grabaciones largas de clase y documentos de apoyo en apuntes limpios o transcripciones completas en PDF. La interfaz sigue el tono de un cuaderno técnico de estudio: superficie clara por defecto para lectura cómoda, modo oscuro real para sesiones nocturnas, jerarquía nítida mediante bordes finos y una única acción principal en azul cobalto por pantalla.

## Colors

- **Surface (`#F8FAFC` / `#0F1419`):** Lienzo principal mate sin brillos ni degradados decorativos.
- **Surface Elevated (`#FFFFFF` / `#161D26`):** Paneles de trabajo, listas de archivos e inspector lateral.
- **Border (`#E2E8F0` / `#263140`):** Líneas de 1 px para separar regiones funcionales sin sombras pesadas.
- **Ink (`#0F172A` / `#E8EEF5`) e Ink Muted (`#475569` / `#94A3B8`):** Contraste >= 7:1 en texto principal y >= 4.5:1 en metadatos.
- **Primary (`#1D4ED8` / `#3B82F6`):** Azul tinta cobalto reservado al botón primario de acción, estado activo de navegación y barra de progreso.
- **Estados semánticos:** `success` (`#059669`) para fases completadas/claves válidas, `warning` (`#D97706`) para avisos recuperables, `danger` (`#DC2626`) para errores o acciones destructivas.

## Typography

- **Plus Jakarta Sans (`@fontsource` offline):** Tipografía principal empaquetada localmente para títulos, controles y texto. Números tabulares (`tabular-nums`) obligatorios en duraciones, porcentajes, tamaños de archivo y contadores.
- **JetBrains Mono (`@fontsource` offline):** Reservada exclusivamente para rutas locales, slots/máscaras de claves API, atajos (`Ctrl+Enter`) y códigos de error técnico.

## Layout

- **Rail izquierdo fijo (`208px` en escritorio, `64px` compacto):** Marca `Clase2PDF`, 5 vistas (`Estudio`, `Progreso`, `Historial`, `Claves API`, `Registro`), comprobación manual de actualizaciones, selector de tema y versión.
- **Estudio (flujo guiado 1. Archivos → 2. Ajustes → 3. Procesar):**
  - Overlay a pantalla completa al arrastrar archivos o carpetas sobre la ventana (`DropOverlay`), ordenación natural automática, duración individual por audio (`ffprobe`), aviso de audio faltante, cola de lotes y reordenación manual por arrastre o teclado.
  - **Inspector derecho (`320px`):** Selector `Apuntes` / `Transcripción`, carpeta destino, formatos (`PDF`, `Word .docx`, `Obsidian`, `Notion`), presets rápidos (`Rápido`, `Equilibrado`, `Máximo`) y acordeón `Modo experto` plegable.
  - **Pie fijo de acción:** Resumen del lote + CTA `Procesar clase` con atajo `Ctrl+Enter`.
- **Progreso:** Barra de progreso + ETA restante aproximado, stepper de 5 fases (`Audio → Transcripción → Triaje → Síntesis → Exportación`), resumen con vista previa/edición integrada y tabla técnica plegable por bloque.
- **Historial y Vista Previa:** Buscador de clases, filtros por modo y fecha, y modal integrado para previsualizar PDF/Markdown o re-exportar.
- **Claves API y Registro:** Gestión/prueba de claves Gemini, envío automático de errores de código (filtrando fallos de red/entorno) y formulario `Reportar fallo` para resultados inesperados.

## Elevation & Depth

Superficie plana con jerarquía por contraste tonal (`surface` vs `surface-elevated`) y bordes de `1px`. Sin sombras difusas en tarjetas repetitivas; sombra sutil únicamente en modales superpuestos.

## Shapes

- `6px` (`sm`) en badges e inputs compactos.
- `8px` (`md`) en botones y controles segmentados.
- `12px` (`lg`) en paneles contenedores y modales.

## Components

- **Botón primario:** Fondo `primary`, texto blanco, foco visible `2px` en azul cobalto, nunca duplicado en la misma vista.
- **Control segmentado:** Selector binario claro para `Apuntes` / `Transcripción`.
- **Tabla de progreso:** Filas compactas con icono de estado (`Pendiente`, `En curso`, `Listo`, `Error`) alimentadas directamente por eventos NDJSON.

## Do's and Don'ts

- **Do:** Usar verbos directos en español (`Procesar clase`, `Abrir PDF`, `Probar todas`).
- **Do:** Respetar `prefers-reduced-motion` y navegación completa por teclado (`Escape` en modales, `<button>` nativos).
- **Don't:** Usar etiquetas ALL-CAPS con tracking ancho, degradados morados ni tarjetas simétricas innecesarias.
- **Don't:** Mostrar rutas o claves API completas en texto plano.
