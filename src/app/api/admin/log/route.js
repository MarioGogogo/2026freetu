import { NextResponse } from "next/server";
import { headers } from 'next/headers'
import { getRequestContext } from '@cloudflare/next-on-pages';
import { mockLog, mockEnabled } from '@/lib/mock';

// ...

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400', // 24 hours
  'Content-Type': 'application/json'
};

// 审核状态过滤条件（针对 LEFT JOIN 出来的 imginfo.rating）
const RATING_WHERE = {
  pending: `(imginfo.rating IS NULL OR imginfo.rating = 0 OR imginfo.rating = -1)`,
  approved: `(imginfo.rating = 1 OR imginfo.rating = 2)`,
  blocked: `(imginfo.rating = 3)`,
};

export const runtime = 'edge';
export async function POST(request) {
  // 获取客户端的IP地址
  try {
    let { page, query, filter } = await request.json()

    if (mockEnabled()) {
      const { data, total } = mockLog(page, query, filter);
      return Response.json({ code: 200, success: true, message: 'success', data, page, total });
    }

    const { env, cf, ctx } = getRequestContext();

    const conditions = [];
    const params = [];
    if (query) {
      // 支持按 URL / IP / Referer 关键词搜索
      conditions.push(`(tgimglog.url LIKE ? OR tgimglog.ip LIKE ? OR tgimglog.referer LIKE ?)`);
      const like = `%${query}%`;
      params.push(like, like, like);
    }
    if (filter && RATING_WHERE[filter]) {
      conditions.push(RATING_WHERE[filter]);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const ps = env.IMG.prepare(`SELECT tgimglog.*, imginfo.rating,imginfo.total FROM tgimglog LEFT JOIN imginfo ON tgimglog.url = imginfo.url ${where} ORDER BY tgimglog.id DESC LIMIT 10 OFFSET ? * 10`).bind(...params, page);
    const { results } = await ps.all()
    const total = await env.IMG.prepare(`SELECT COUNT(*) as total FROM tgimglog LEFT JOIN imginfo ON tgimglog.url = imginfo.url ${where}`).bind(...params).first()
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
