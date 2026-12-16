import pkg from '../package.json' with {type:'json'};

const token = process.platform === 'linux' && process.env.MINIREEL_UPDATER_TOKEN;
let applying = false;

export async function handleUpdates(req,res,url,fail) {
  const action = new Map([
    ['GET /api/update','status'], ['POST /api/update/check','check'],
    ['POST /api/update/upload','upload'], ['POST /api/update/apply','apply'],
  ]).get(req.method+' '+url.pathname);
  if (!action) return fail(405,'不支持的更新操作');
  const send = (status,body) => {
    res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    res.end(JSON.stringify(body));
  };
  if (!token) {
    if (action !== 'status') return fail(403,'仅限 Linux Docker 部署');
    return send(200,{ok:true,enabled:false,installed:{web:pkg.version}});
  }
  const component = url.searchParams.get('component');
  const writing = action === 'apply' || action === 'upload';
  if (writing && !['core','web'].includes(component)) return fail(400,'请选择组件');
  if (applying && writing) return fail(409,'已有更新正在处理');
  if (writing) applying = true;
  try {
    const limit = action === 'upload' ? 24*1024*1024 : 1024;
    if (Number(req.headers['content-length']) > limit) return fail(413,'更新包过大');
    if (action === 'upload' && req.headers['content-type'] !== 'application/zip') return fail(415,'请上传 ZIP');
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({destroyOnReturn:false})) {
      size += chunk.length;
      if (size > limit) return fail(413,'请求体过大');
      chunks.push(chunk);
    }
    const path = action + (writing ? '/'+component : '');
    const response = await fetch('http://127.0.0.1:8790/'+path,{
      method:'POST', redirect:'error', headers:{'X-Update-Key':token},
      body:Buffer.concat(chunks), signal:AbortSignal.timeout(60000),
    });
    send(response.status,await response.json());
  } catch {
    fail(503,'更新服务暂时无法连接，请稍后检查版本');
  } finally {
    if (writing) applying = false;
  }
}
