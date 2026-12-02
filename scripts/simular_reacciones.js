db = db.getSiblingDB("ContentFlowDB");

const pub = db.publicaciones.findOne();
const usuarios = db.usuarios.find().limit(20).toArray();

const nuevasReacciones = usuarios.map((u, idx) => ({
  usuario_id: u._id,
  publicacion_id: pub._id,
  tipo_reaccion: "Me encanta",
  fecha: new Date("2025-06-30T20:00:00Z").toISOString(),
  _prueba_ep3: idx + 1
}));

const res = db.reacciones.insertMany(nuevasReacciones);
print("Publicación real utilizada:", pub._id);
print("Reacciones insertadas:", Object.keys(res.insertedIds).length);
