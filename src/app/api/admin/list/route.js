
import { getRequestContext } from '@cloudflare/next-on-pages';
import { mockList, mockEnabled } from '@/lib/mock';

// ...

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400', // 24 hours
  'Content-Type': 'application/json'
};

// 审核状态过滤条件（与 src/lib/mock.js 中的 RATING_FILTERS 保持一致）
const RATING_WHERE = {
  pending: `(rating IS NULL OR rating = 0 OR rating = -1)`,
  approved: `(rating = 1 OR rating = 2)`,
  blocked: `(rating = 3)`,
};

export const runtime = 'edge';
export async function POST(request) {
  // 获取客户端的IP地址
  try {
    let { page, query, filter } = await request.json()

    if (mockEnabled()) {
      const { data, total } = mockList(page, query, filter);
      return Response.json({ code: 200, success: true, message: 'success', data, page, total });
    }

    const { env, cf, ctx } = getRequestContext();

    const conditions = [];
    const params = [];
    if (query) {
      // 支持按 URL / IP / Referer 关键词搜索
      conditions.push(`(url LIKE ? OR ip LIKE ? OR referer LIKE ?)`);
      const like = `%${query}%`;
      params.push(like, like, like);
    }
    if (filter && RATING_WHERE[filter]) {
      conditions.push(RATING_WHERE[filter]);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const ps = env.IMG.prepare(`SELECT * FROM imginfo ${where} ORDER BY id DESC LIMIT 10 OFFSET ? * 10`).bind(...params, page);
    const { results } = await ps.all()
    const total = await env.IMG.prepare(`SELECT COUNT(*) as total FROM imginfo ${where}`).bind(...params).first()
    return Response.json({
      "code": 200,
      "success": true,
      "message": "success",
      "data": results,
      "page": page,
      "total": total.total
    });

  } catch (error) {

    return Response.json({
      "code": 500,
      "success": false,
      "message": error.message,
      "data": null,
    }, {
      status: 500,
      headers: corsHeaders,
    })
  }

}
