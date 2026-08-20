# ABET · Cuadro resumen colaborativo

Aplicación HTML/CSS/JavaScript de una sola pantalla para actualizar el cuadro resumen ABET junto con el equipo. Conserva los estados mediante listas desplegables con colores, filtra por carrera y modalidad, importa Excel y exporta la tabla visible a PNG con la fecha elegida.

## Uso

1. Abre la página y, si corresponde, inicia sesión con Google.
2. Importa el Excel. Debe tener una fila de encabezados con `Carrera` y `Modalidad`; las demás columnas se mapean con los encabezados del cuadro.
3. Selecciona estado y escribe los detalles. Los cambios se sincronizan en tiempo real para los usuarios conectados.
4. Aplica filtros si necesitas una vista por carrera o modalidad, coloca la fecha y pulsa **Exportar PNG**.

Las cajas de detalle de cada fila se ajustan todas a la misma altura de esa fila; una fila no modifica el alto de las demás.

## Firebase

Para la colaboración, habilita Firestore Database. No se usa Firebase Authentication: cualquier persona con el enlace puede leer y actualizar el mismo cuadro. Publica estas reglas:

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /abetMeta/{record} {
      allow read, write: if true;
    }
  }
}
```

## Publicación

En GitHub Pages, despliega desde la rama `main` y la carpeta raíz. No requiere compilación ni servidor.
