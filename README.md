# ContentFlow – Evaluación Parcial N°3 (Forma A)

Proyecto de explotación de datos NoSQL para la asignatura **BDY0101** utilizando **MongoDB Atlas**, **Apache NiFi** y **MongoDB Atlas Charts**.

## Estructura del repositorio
- `docker-compose.yml`: Despliegue local de Apache NiFi.
- `nifi/Limpieza_reacciones.json`: Flujo de limpieza de reacciones duplicadas (`GetMongo -> QueryRecord -> PutMongoRecord`).
- `scripts/auditar_calidad.js`: Auditoría inicial de calidad de datos sobre `ContentFlowDB`.
- `scripts/actualizar.js`: Pipelines de agregación idempotentes (`$merge`) hacia `contentflow_analitica`.
- `scripts/simular_reacciones.js`: Inserción de 20 reacciones reales para evidencia de automatización.
- `capturas/`: Evidencias de ejecución y dashboard antes/después.
- `docs/`: Informe técnico en PDF (`Informe_EP3_FormaA.pdf`).

## Pasos de ejecución
1. Cargar las 5 colecciones desde `AnexoForma_A.zip` en la base `ContentFlowDB` de MongoDB Atlas.
2. Ejecutar `scripts/auditar_calidad.js` en MongoDB Compass (`>_ MONGOSH`) o `mongosh` para registrar las cifras "ANTES".
3. Levantar Apache NiFi con `docker compose up -d` e importar `nifi/Limpieza_reacciones.json` (configurando tu propia URI de Atlas en NiFi sin subir credenciales al repositorio).
4. Ejecutar el flujo de NiFi una vez (**Run Once** en `GetMongo`) para generar `ContentFlowDB.reacciones_limpias` (4.800 documentos).
5. Ejecutar `scripts/actualizar.js` en `mongosh` o MongoDB Compass (`>_ MONGOSH`) para construir `contentflow_analitica`.
6. Visualizar los 9 gráficos y KPIs en el dashboard `ContentFlow – Panel de interacción` en Atlas Charts.
7. Para evidencia de automatización (IE8): capturar el dashboard "ANTES", ejecutar `scripts/simular_reacciones.js`, vaciar `reacciones_limpias`, volver a ejecutar NiFi y `scripts/actualizar.js`, y capturar el dashboard "DESPUÉS".
