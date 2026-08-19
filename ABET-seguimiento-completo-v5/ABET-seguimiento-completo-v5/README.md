# ABET · Seguimiento académico

Aplicación HTML/CSS/JavaScript para consolidar el seguimiento ABET de todas las carreras. Incluye dashboard ejecutivo, matriz editable con filtros y tablero de tareas tipo Trello. El conjunto inicial se diseñó a partir de `Status ABET - 2026-01.xlsx`.

## Puesta en marcha con Firebase

El proyecto ya contiene la configuración web entregada. Para que los cambios se compartan entre las dos personas:

1. En Firebase Console, habilita **Firestore Database** (modo producción) y **Authentication** con Google y Anonymous.
2. Publica estas reglas de Firestore para el equipo autenticado:

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /abetRecords/{record} {
      allow read, write: if request.auth != null;
    }
    match /abetMeta/{record} {
      allow read, write: if request.auth != null;
    }
  }
}
```

3. En Authentication > Settings > Authorized domains, agrega el dominio de GitHub Pages (`<usuario>.github.io`).

La primera persona que abra la web cargará la base inicial en Firestore. La vista se sincroniza automáticamente para ambos usuarios. El botón de inicio de sesión permite identificar a la persona mediante Google; el acceso anónimo mantiene una vía compartida de respaldo.

## Publicación en GitHub Pages

En GitHub, configura Pages para desplegar desde la rama `main` y la carpeta raíz. No requiere compilación ni servidor.

## Histórico e importación de cuadros resumen

La vista **Histórico** permite crear una nueva versión del cuadro resumen a partir de un archivo Excel (`.xlsx`, `.xls` o `.csv`). El importador busca una fila que contenga los encabezados **Carrera** y **Modalidad**, mapea las columnas del cuadro ABET y guarda una instantánea con la fecha elegida.

Cada versión conserva sus filas, fecha, archivo de origen y la preferencia **Mostrar fecha al exportar PNG**. El histórico completo puede exportarse e importarse como JSON para respaldo o traslado entre navegadores.

La exportación PNG usa una tabla estática especial en lugar de capturar los `select` y `textarea` de edición. Esto evita que los textos queden desplazados, cortados o fuera de sus celdas. En las celdas **EN PROCESO**, la imagen exportada compacta el detalle a **Total** y **Pendientes** cuando esos valores existen.

## Celdas EN PROCESO

- Se conserva y muestra **todo el texto escrito** en cada `.cell-state.status-proceso`; no se filtran líneas ni se limita a Total/Pendientes.
- Al exportar a PNG se incluye el detalle completo de la celda.
- Las áreas editables EN PROCESO se sincronizan en altura: si una se redimensiona manualmente, todas adoptan la misma altura, sin quedar por debajo de la necesaria para mostrar el contenido completo.
