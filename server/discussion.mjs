import { randomUUID } from 'node:crypto';

// Private room comments are independent of the catalog provider. No upstream
// identities, IP addresses, email addresses or internal user IDs are returned.
export function openDiscussion(db, err) {
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS comments(
      id TEXT PRIMARY KEY, drama TEXT NOT NULL, author TEXT NOT NULL,
      episode INTEGER NOT NULL, content TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS comments_drama_time ON comments(drama,created DESC);
    CREATE TABLE IF NOT EXISTS comment_hearts(
      comment TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
      voter TEXT NOT NULL, PRIMARY KEY(comment,voter)
    );
  `);
  const list=db.prepare(`
    SELECT c.*, (SELECT count(*) FROM comment_hearts h WHERE h.comment=c.id) likes,
      EXISTS(SELECT 1 FROM comment_hearts h WHERE h.comment=c.id AND h.voter=?) liked
    FROM comments c WHERE drama=? ORDER BY created DESC, rowid DESC LIMIT 100
  `);
  const lookup=db.prepare('SELECT author FROM comments WHERE drama=? AND id=?');
  const insert=db.prepare('INSERT INTO comments VALUES (?,?,?,?,?,?)');
  const erase=db.prepare('DELETE FROM comments WHERE id=?');
  const vote=db.prepare('INSERT OR IGNORE INTO comment_hearts VALUES (?,?)');
  const unvote=db.prepare('DELETE FROM comment_hearts WHERE comment=? AND voter=?');
  const removeUser=id=>{
    db.prepare('DELETE FROM comments WHERE author=?').run(id);
    db.prepare('DELETE FROM comment_hearts WHERE voter=?').run(id);
  };
  const read=(dramaId,user,users)=>{
    const names=new Map(users.map(u=>[u.id,u.nickname]));
    return {comments:list.all(user.id,dramaId).map(c=>({
      id:c.id,author:names.get(c.author)??'已注销',content:c.content,created:c.created,episode:c.episode,
      liked:!!c.liked,likes:c.likes,canDelete:user.id===c.author||user.role==='admin',
    }))};
  };
  const edit=(method,dramaId,input,user,t)=>{
    if(method==='POST'){
      const content=typeof input.content==='string'?input.content.trim():'';
      if(!content||content.length>500||!Number.isInteger(input.episode)||input.episode<1||input.episode>1000)err(400,'请输入 1 到 500 字的留言和有效集数');
      insert.run(randomUUID(),dramaId,user.id,input.episode,content,t);
      return;
    }
    const {id,liked}=input;
    const row=typeof id==='string'&&lookup.get(dramaId,id);
    if(!row)err(404,'留言不存在');
    if(method==='DELETE'){
      if(user.id!==row.author&&user.role!=='admin')err(403,'只能删除自己的留言');
      erase.run(id);
    } else {
      if(typeof liked!=='boolean')err(400,'状态无效');
      (liked?vote:unvote).run(id,user.id);
    }
  };
  return {read,edit,removeUser};
}
