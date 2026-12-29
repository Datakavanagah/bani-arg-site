export function revision(db,id){
  return db.prepare('SELECT coalesce(max(rev),1) AS n FROM document_versions WHERE doc=?').get(id).n;
}

export function attachedFile(db,org,ref){
  const rev=ref.rev??1;
  return db.prepare(`SELECT d.filename,d.content FROM documents d WHERE d.org=? AND d.id=?
    AND ?=coalesce((SELECT max(rev) FROM document_versions WHERE doc=d.id),1)
    UNION ALL SELECT v.filename,v.content FROM document_versions v JOIN documents d ON d.id=v.doc
    WHERE d.org=? AND d.id=? AND v.rev=? AND v.content IS NOT NULL`).get(org,ref.id,rev,org,ref.id,rev);
}
