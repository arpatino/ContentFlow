var dbOrigen = db.getSiblingDB("ContentFlowDB");

dbOrigen.publicaciones.createIndex({ usuario_id: 1 });
dbOrigen.reacciones_limpias.createIndex({ publicacion_id: 1 });
dbOrigen.reacciones_limpias.createIndex({ usuario_id: 1 });
dbOrigen.comentarios.createIndex({ publicacion_id: 1 });
dbOrigen.comentarios.createIndex({ usuario_id: 1 });

dbOrigen.publicaciones.aggregate([
  {
    $lookup: {
      from: "reacciones_limpias",
      localField: "_id",
      foreignField: "publicacion_id",
      pipeline: [{ $count: "total" }],
      as: "reac_cnt"
    }
  },
  {
    $lookup: {
      from: "comentarios",
      localField: "_id",
      foreignField: "publicacion_id",
      pipeline: [
        {
          $match: {
            $expr: {
              $ne: [
                { $trim: { input: { $ifNull: ["$texto", { $ifNull: ["$comentario", ""] }] } } },
                ""
              ]
            }
          }
        },
        { $count: "total" }
      ],
      as: "com_cnt"
    }
  },
  {
    $addFields: {
      fecha_dt: { $toDate: "$fecha_publicacion" },
      reacciones: { $ifNull: [{ $arrayElemAt: ["$reac_cnt.total", 0] }, 0] },
      comentarios: { $ifNull: [{ $arrayElemAt: ["$com_cnt.total", 0] }, 0] }
    }
  },
  {
    $project: {
      _id: 1,
      categoria: 1,
      tipo: { $ifNull: ["$tipo", "$tipo_publicacion"] },
      fecha_publicacion: "$fecha_dt",
      hora: { $hour: "$fecha_dt" },
      reacciones: 1,
      comentarios: 1,
      interacciones: { $add: ["$reacciones", "$comentarios"] }
    }
  },
  {
    $merge: {
      into: { db: "contentflow_analitica", coll: "interacciones_publicacion" },
      on: "_id",
      whenMatched: "replace",
      whenNotMatched: "insert"
    }
  }
]);

dbOrigen.usuarios.aggregate([
  {
    $lookup: {
      from: "publicaciones",
      localField: "_id",
      foreignField: "usuario_id",
      pipeline: [{ $count: "total" }],
      as: "pub_cnt"
    }
  },
  {
    $lookup: {
      from: "reacciones_limpias",
      localField: "_id",
      foreignField: "usuario_id",
      pipeline: [{ $count: "total" }],
      as: "reac_cnt"
    }
  },
  {
    $lookup: {
      from: "comentarios",
      localField: "_id",
      foreignField: "usuario_id",
      pipeline: [
        {
          $match: {
            $expr: {
              $ne: [
                { $trim: { input: { $ifNull: ["$texto", { $ifNull: ["$comentario", ""] }] } } },
                ""
              ]
            }
          }
        },
        { $count: "total" }
      ],
      as: "com_cnt"
    }
  },
  {
    $addFields: {
      pais_trim: { $trim: { input: { $ifNull: ["$pais", ""] } } },
      total_interacciones: {
        $add: [
          { $ifNull: [{ $arrayElemAt: ["$pub_cnt.total", 0] }, 0] },
          { $ifNull: [{ $arrayElemAt: ["$reac_cnt.total", 0] }, 0] },
          { $ifNull: [{ $arrayElemAt: ["$com_cnt.total", 0] }, 0] }
        ]
      }
    }
  },
  {
    $addFields: {
      pais_normalizado: {
        $concat: [
          { $toUpper: { $substrCP: ["$pais_trim", 0, 1] } },
          {
            $toLower: {
              $substrCP: [
                "$pais_trim",
                1,
                { $max: [0, { $subtract: [{ $strLenCP: "$pais_trim" }, 1] }] }
              ]
            }
          }
        ]
      }
    }
  },
  {
    $project: {
      _id: 1,
      nombre: 1,
      pais: "$pais_normalizado",
      dispositivo: 1,
      interacciones: "$total_interacciones",
      segmento: {
        $switch: {
          branches: [
            { case: { $gte: ["$total_interacciones", 40] }, then: "Alto" },
            { case: { $gte: ["$total_interacciones", 10] }, then: "Medio" },
            { case: { $gte: ["$total_interacciones", 1] }, then: "Bajo" }
          ],
          default: "Inactivo"
        }
      }
    }
  },
  {
    $merge: {
      into: { db: "contentflow_analitica", coll: "actividad_usuario" },
      on: "_id",
      whenMatched: "replace",
      whenNotMatched: "insert"
    }
  }
]);

dbOrigen.campanas.aggregate([
  {
    $lookup: {
      from: "reacciones_limpias",
      localField: "publicaciones_asociadas",
      foreignField: "publicacion_id",
      pipeline: [{ $count: "total" }],
      as: "reac_cnt"
    }
  },
  {
    $lookup: {
      from: "comentarios",
      localField: "publicaciones_asociadas",
      foreignField: "publicacion_id",
      pipeline: [
        {
          $match: {
            $expr: {
              $ne: [
                { $trim: { input: { $ifNull: ["$texto", { $ifNull: ["$comentario", ""] }] } } },
                ""
              ]
            }
          }
        },
        { $count: "total" }
      ],
      as: "com_cnt"
    }
  },
  {
    $addFields: {
      reacciones_logradas: { $ifNull: [{ $arrayElemAt: ["$reac_cnt.total", 0] }, 0] },
      comentarios_logrados: { $ifNull: [{ $arrayElemAt: ["$com_cnt.total", 0] }, 0] },
      meta_reacciones: "$metricas_objetivo.reacciones",
      meta_comentarios: "$metricas_objetivo.comentarios"
    }
  },
  {
    $addFields: {
      cumplimiento_reacciones: {
        $cond: [
          { $gt: ["$meta_reacciones", 0] },
          {
            $round: [
              { $multiply: [{ $divide: ["$reacciones_logradas", "$meta_reacciones"] }, 100] },
              1
            ]
          },
          0
        ]
      },
      cumplimiento_comentarios: {
        $cond: [
          { $gt: ["$meta_comentarios", 0] },
          {
            $round: [
              { $multiply: [{ $divide: ["$comentarios_logrados", "$meta_comentarios"] }, 100] },
              1
            ]
          },
          0
        ]
      }
    }
  },
  {
    $project: {
      _id: 1,
      nombre: 1,
      reacciones_logradas: 1,
      comentarios_logrados: 1,
      meta_reacciones: 1,
      meta_comentarios: 1,
      cumplimiento_reacciones: 1,
      cumplimiento_comentarios: 1,
      estado: {
        $switch: {
          branches: [
            {
              case: {
                $and: [
                  { $gte: ["$cumplimiento_reacciones", 100] },
                  { $gte: ["$cumplimiento_comentarios", 100] }
                ]
              },
              then: "Cumplida"
            },
            {
              case: {
                $or: [
                  { $gte: ["$cumplimiento_reacciones", 100] },
                  { $gte: ["$cumplimiento_comentarios", 100] }
                ]
              },
              then: "Parcial"
            }
          ],
          default: "No cumplida"
        }
      }
    }
  },
  {
    $merge: {
      into: { db: "contentflow_analitica", coll: "cumplimiento_campanas" },
      on: "_id",
      whenMatched: "replace",
      whenNotMatched: "insert"
    }
  }
]);

var dbAnalitica = db.getSiblingDB("contentflow_analitica");
print("reacciones_limpias:", dbOrigen.reacciones_limpias.countDocuments());
print("interacciones_publicacion:", dbAnalitica.interacciones_publicacion.countDocuments());
print("actividad_usuario:", dbAnalitica.actividad_usuario.countDocuments());
print("cumplimiento_campanas:", dbAnalitica.cumplimiento_campanas.countDocuments());
print("Países normalizados:", dbAnalitica.actividad_usuario.distinct("pais"));
