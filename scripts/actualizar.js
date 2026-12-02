var dbOrigen = db.getSiblingDB("ContentFlowDB");

[["publicaciones", "usuario_id"], ["reacciones_limpias", "publicacion_id"], ["reacciones_limpias", "usuario_id"], ["comentarios", "publicacion_id"], ["comentarios", "usuario_id"]]
  .forEach(([c, f]) => dbOrigen[c].createIndex({ [f]: 1 }));

var filtroTexto = { $expr: { $ne: [{ $trim: { input: { $ifNull: ["$texto", { $ifNull: ["$comentario", ""] }] } } }, ""] } };
var lookupCnt = (from, localField, foreignField, as, match) => ({
  $lookup: { from, localField, foreignField, pipeline: match ? [{ $match: match }, { $count: "n" }] : [{ $count: "n" }], as }
});
var getN = (as) => ({ $ifNull: [{ $arrayElemAt: ["$" + as + ".n", 0] }, 0] });
var pct = (num, den) => ({ $cond: [{ $gt: [den, 0] }, { $round: [{ $multiply: [{ $divide: [num, den] }, 100] }, 1] }, 0] });
var mergeTo = (coll) => ({ $merge: { into: { db: "contentflow_analitica", coll }, on: "_id", whenMatched: "replace", whenNotMatched: "insert" } });


dbOrigen.publicaciones.aggregate([
  lookupCnt("reacciones_limpias", "_id", "publicacion_id", "rc"),
  lookupCnt("comentarios", "_id", "publicacion_id", "cc", filtroTexto),
  { $addFields: { fecha_dt: { $toDate: "$fecha_publicacion" }, reacciones: getN("rc"), comentarios: getN("cc") } },
  { $project: { _id: 1, categoria: 1, tipo: { $ifNull: ["$tipo", "$tipo_publicacion"] }, fecha_publicacion: "$fecha_dt", hora: { $hour: "$fecha_dt" }, reacciones: 1, comentarios: 1, interacciones: { $add: ["$reacciones", "$comentarios"] } } },
  mergeTo("interacciones_publicacion")
]);

dbOrigen.usuarios.aggregate([
  lookupCnt("publicaciones", "_id", "usuario_id", "pc"),
  lookupCnt("reacciones_limpias", "_id", "usuario_id", "rc"),
  lookupCnt("comentarios", "_id", "usuario_id", "cc", filtroTexto),
  { $addFields: { pais_trim: { $trim: { input: { $ifNull: ["$pais", ""] } } }, interacciones: { $add: [getN("pc"), getN("rc"), getN("cc")] } } },
  { $project: {
    _id: 1, nombre: 1, dispositivo: 1, interacciones: 1,
    pais: { $concat: [{ $toUpper: { $substrCP: ["$pais_trim", 0, 1] } }, { $toLower: { $substrCP: ["$pais_trim", 1, { $max: [0, { $subtract: [{ $strLenCP: "$pais_trim" }, 1] }] }] } }] },
    segmento: { $switch: { branches: [{ case: { $gte: ["$interacciones", 40] }, then: "Alto" }, { case: { $gte: ["$interacciones", 10] }, then: "Medio" }, { case: { $gte: ["$interacciones", 1] }, then: "Bajo" }], default: "Inactivo" } }
  } },
  mergeTo("actividad_usuario")
]);

dbOrigen.campanas.aggregate([
  lookupCnt("reacciones_limpias", "publicaciones_asociadas", "publicacion_id", "rc"),
  lookupCnt("comentarios", "publicaciones_asociadas", "publicacion_id", "cc", filtroTexto),
  { $addFields: { reacciones_logradas: getN("rc"), comentarios_logrados: getN("cc"), meta_reacciones: "$metricas_objetivo.reacciones", meta_comentarios: "$metricas_objetivo.comentarios" } },
  { $addFields: { cumplimiento_reacciones: pct("$reacciones_logradas", "$meta_reacciones"), cumplimiento_comentarios: pct("$comentarios_logrados", "$meta_comentarios") } },
  { $project: {
    _id: 1, nombre: 1, reacciones_logradas: 1, comentarios_logrados: 1, meta_reacciones: 1, meta_comentarios: 1, cumplimiento_reacciones: 1, cumplimiento_comentarios: 1,
    estado: { $switch: { branches: [{ case: { $and: [{ $gte: ["$cumplimiento_reacciones", 100] }, { $gte: ["$cumplimiento_comentarios", 100] }] }, then: "Cumplida" }, { case: { $or: [{ $gte: ["$cumplimiento_reacciones", 100] }, { $gte: ["$cumplimiento_comentarios", 100] }] }, then: "Parcial" }], default: "No cumplida" } }
  } },
  mergeTo("cumplimiento_campanas")
]);

var dbAnalitica = db.getSiblingDB("contentflow_analitica");
print("reacciones_limpias:", dbOrigen.reacciones_limpias.countDocuments());
print("interacciones_publicacion:", dbAnalitica.interacciones_publicacion.countDocuments());
print("actividad_usuario:", dbAnalitica.actividad_usuario.countDocuments());
print("cumplimiento_campanas:", dbAnalitica.cumplimiento_campanas.countDocuments());
print("Países normalizados:", dbAnalitica.actividad_usuario.distinct("pais"));