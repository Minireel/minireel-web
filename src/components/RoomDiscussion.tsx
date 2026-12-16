import React, { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { catalogPath, useCatalogRuntime, useRemoteCatalog } from '../hooks/useCatalog';

interface Review {
  id: string;
  author: string;
  text: string;
  likes: number;
  rating: number;
  created: number;
  replies: number;
}
interface ReviewPage { reviews: Review[]; total: number; next?: number }

export function RoomDiscussion({dramaId}: {dramaId: string}) {
  const {session, provider} = useCatalogRuntime();
  const [thread, setThread] = useState<Review>();
  const [pages, setPages] = useState([0]);
  const [replyPages, setReplyPages] = useState([0]);
  const [history, navigate] = thread ? [replyPages, setReplyPages] : [pages, setPages];
  const enabled = provider === 'core' && /^\d+$/.test(dramaId);
  const {data, status, retry} = useRemoteCatalog<ReviewPage>(session, enabled,
    catalogPath('reviews', {id:dramaId, parent:thread?.id, offset:history[history.length-1]}));
  const next = data?.next;
  return (
    <section className="flex flex-col gap-3 min-h-0 h-full">
      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
        {thread ? <button onClick={() => setThread(undefined)}>← 返回剧评</button> : <strong>剧评</strong>}
        {data && <span>{thread ? '回复' : '全部'} · {data.total.toLocaleString()}</span>}
      </div>
      {thread && <p className="line-clamp-2 text-sm text-ink-secondary">{thread.author} · {thread.text}</p>}
      {!enabled || status === 'missing' ? <p className="text-sm text-ink-muted">这部剧暂未提供剧评</p> :
        status === 'loading' ? <p role="status" className="text-sm text-ink-muted">加载中…</p> :
        status === 'error' && <button onClick={retry} className="text-sm text-ink-muted">加载失败，点击重试</button>}
      <div key={thread?.id + ':' + history.length} className="flex-1 min-h-0 overflow-y-auto space-y-3">
        {data?.reviews.length === 0 && <p className="text-sm text-ink-muted">暂无内容</p>}
        {data?.reviews.map(c => (
          <article key={c.id} className="rounded-2xl bg-subtle p-3.5 text-xs text-ink">
            <div className="flex items-center gap-2 text-ink-muted">
              <strong className="truncate text-ink-strong">{c.author || '匿名'}</strong>
              {c.rating > 0 && <span className="text-accent-mist">{c.rating} 分</span>}
              {c.created > 0 && <time className="ml-auto shrink-0">{new Date(c.created).toLocaleDateString()}</time>}
            </div>
            <p className="my-2 break-words whitespace-pre-wrap leading-relaxed">{c.text || '非文字内容'}</p>
            <div className="flex items-center justify-end gap-2 text-ink-secondary">
              {!thread && c.replies > 0 && <button className="mr-auto" onClick={() => {
                setReplyPages([0]); setThread(c);
              }}>查看 {c.replies} 条回复</button>}
              <ThumbsUp className="h-3.5 w-3.5" />{c.likes}
            </div>
          </article>
        ))}
      </div>
      <div className="flex justify-between text-xs text-ink-secondary">
        {history.length > 1 && <button onClick={() => navigate(history.slice(0,-1))}>上一页</button>}
        {next !== undefined && <button className="ml-auto" onClick={() => navigate([...history,next])}>下一页</button>}
      </div>
    </section>
  );
}
