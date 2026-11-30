import { getRequestContext } from '@cloudflare/next-on-pages';
import { mockStats, mockEnabled } from '@/lib/mock';

// 管理后台「快捷统计」卡片数据源：聚合 imginfo / tgimglog 两张表。
// 返回字段：totalImages / totalViews / pendingReview / approved / blocked / todayViews / yesterdayViews / totalLogs

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400', // 24 hours
  'Content-Type': 'application/json'
};

export const runtime = 'edge';

// 与各上传路由中 get_nowTime() 的日期部分保持一致（Asia/Shanghai，zh-CN），用于按天匹配 time 字符串前缀
function getDayPrefix(offsetDays = 0) {
  const options = {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  const timedata = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('zh-CN', options).format(timedata);
}

export async function GET() {
  if (mockEnabled()) {
    return Response.json({ code: 200, success: true, message: 'success', data: mockStats() });
  }

  try {
    const { env, cf, ctx } = getRequestContext();

    if (!env.IMG) {
      return Response.json({
        code: 500,
        success: false,
        message: 'no db',
        data: null,
      }, {
        status: 500,
        headers: corsHeaders,
      })
    }

    const todayPrefix = `${getDayPrefix(0)}%`;
    const yesterdayPrefix = `${getDayPrefix(-1)}%`;

    const count = (row) => Number(row?.c ?? 0);

    const [
      totalImagesRow,
      totalViewsRow,
      pendingRow,
      approvedRow,
      blockedRow,
      todayViewsRow,
      yesterdayViewsRow,
      totalLogsRow,
    ] = await Promise.all([
      env.IMG.prepare(`SELECT COUNT(*) as c FROM imginfo`).first(),
      env.IMG.prepare(`SELECT COALESCE(SUM(total), 0) as c FROM imginfo`).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM imginfo WHERE rating IS NULL OR rating = 0 OR rating = -1`).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM imginfo WHERE rating = 1 OR rating = 2`).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM imginfo WHERE rating = 3`).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM tgimglog WHERE time LIKE ?`).bind(todayPrefix).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM tgimglog WHERE time LIKE ?`).bind(yesterdayPrefix).first(),
      env.IMG.prepare(`SELECT COUNT(*) as c FROM tgimglog`).first(),
    ]);

    return Response.json({
      code: 200,
      success: true,
      message: 'success',
      data: {
        totalImages: count(totalImagesRow),
        totalViews: count(totalViewsRow),
        pendingReview: count(pendingRow),
        approved: count(approvedRow),
        blocked: count(blockedRow),
        todayViews: count(todayViewsRow),
        yesterdayViews: count(yesterdayViewsRow),
        totalLogs: count(totalLogsRow),
      },
    })
  } catch (error) {
    return Response.json({
      code: 500,
      success: false,
      message: error.message,
      data: null,
    }, {
      status: 500,
      headers: corsHeaders,
    })
  }
}
