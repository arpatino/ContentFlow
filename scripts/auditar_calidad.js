db = db.getSiblingDB("ContentFlowDB");

print("1. CONTEO INICIAL DE DOCUMENTOS");
print("usuarios:", db.usuarios.countDocuments());
print("publicaciones:", db.publicaciones.countDocuments());
print("reacciones:", db.reacciones.countDocuments());
print("comentarios:", db.comentarios.countDocuments());
print("campanas:", db.campanas.countDocuments());

print("2. VERIFICACIÓN DE NOMBRES DE CAMPOS (1 DOC POR COLECCIÓN)");
print("usuarios:");      printjson(db.usuarios.findOne());
print("publicaciones:"); printjson(db.publicaciones.findOne());
print("reacciones:");    printjson(db.reacciones.findOne());
print("comentarios:");   printjson(db.comentarios.findOne());
print("campanas:");      printjson(db.campanas.findOne());

print("3. AUDITORÍA T1: REACCIONES DUPLICADAS (ANTES)");
const dupReac = db.reacciones.aggregate([
  {
    $group: {
      _id: {
        u: "$usuario_id",
        p: "$publicacion_id",
        t: "$tipo_reaccion",
        f: "$fecha"
      },
      cant: { $sum: 1 }
    }
  },
  { $match: { cant: { $gt: 1 } } },
  {
    $group: {
      _id: null,
      grupos_duplicados: { $sum: 1 },
      registros_duplicados_sobrantes: { $sum: { $subtract: ["$cant", 1] } }
    }
  }
]).toArray();
printjson(dupReac);

print("4. AUDITORÍA T2: COMENTARIOS CON TEXTO VACÍO (ANTES)");
print("Comentarios vacíos o solo espacios:", db.comentarios.countDocuments({
  $or: [
    { texto: { $in: ["", null] } }, { texto: /^\s*$/ },
    { comentario: { $in: ["", null] } }, { comentario: /^\s*$/ }
  ]
}));

print("5. AUDITORÍA T3: PAÍSES SIN NORMALIZAR (ANTES)");
const paisesAntes = db.usuarios.distinct("pais");
print("Cantidad de variantes distintas en pais:", paisesAntes.length);
printjson(paisesAntes);

print("6. AUDITORÍA T4: FECHAS COMO TEXTO E INCONSISTENCIAS (ANTES)");
print("Publicaciones con fecha_publicacion tipo string:", db.publicaciones.countDocuments({ fecha_publicacion: { $type: "string" } }));
print("Campañas con fecha_fin < fecha_inicio:", db.campanas.countDocuments({
  $expr: { $lt: [{ $toDate: "$fecha_fin" }, { $toDate: "$fecha_inicio" }] }
}));
const rangoFechas = db.publicaciones.aggregate([
  { $project: { dt: { $toDate: "$fecha_publicacion" } } },
  { $group: { _id: null, fecha_min: { $min: "$dt" }, fecha_max: { $max: "$dt" } } }
]).toArray();
print("Rango de fechas en publicaciones:", JSON.stringify(rangoFechas));
