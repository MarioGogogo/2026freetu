// 本地开发用的 mock 数据，仅用于在 next dev 下预览 UI。
// 通过环境变量 USE_MOCK_DATA=1 启用；设为空则返回空数据，便于预览"无数据"状态。
// 线上(edge runtime)不会执行到这里。

const hasData = process.env.USE_MOCK_DATA !== 'empty';

// 与 /api/admin/list、/api/admin/log 中的 SQL 条件保持一致
export const RATING_FILTERS = {
  pending: (r) => r.rating === 0 || r.rating === -1 || r.rating == null,
  approved: (r) => r.rating === 1 || r.rating === 2,
  blocked: (r) => r.rating === 3,
};

function matchesQuery(row, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return [row.url, row.ip, row.referer].some((v) => String(v || '').toLowerCase().includes(q));
}

function paginate(rows, page) {
  const total = rows.length;
  const start = page * 10;
  return { data: rows.slice(start, start + 10), total };
}

const imgPool = [
  'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?w=400',
  'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=400',
  'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=400',
  'https://images.unsplash.com/photo-1592194996308-7b43878e84a6?w=400',
];

function buildList(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    url: `/file/mock-${i + 1}.png`,
    referer: i % 2 === 0 ? 'https://t.me/somechannel' : '直接访问',
    ip: `101.${i % 200}.${(i * 7) % 250}.${(i * 13) % 250}`,
    rating: [0, 1, 2, 3][i % 4],
    total: (i + 1) * 3,
    time: `2026年6月${(i % 28) + 1}日 ${i % 2 === 0 ? '14:30:00' : '09:15:00'}`,
  }));
}

function buildLog(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    url: `/file/mock-${(i % 4) + 1}.png`,
    referer: i % 3 === 0 ? 'https://t.me/somechannel' : '直接访问',
    ip: `101.${i % 200}.${(i * 5) % 250}.${(i * 11) % 250}`,
    time: `2026年6月${(i % 28) + 1}日 ${i % 2 === 0 ? '14:30:00' : '09:15:00'}`,
    rating: [0, 1, 2, 3][i % 4],
    total: ((i % 4) + 1) * 3,
  }));
}

// list 总共 23 条，log 总共 23 条，方便测试分页
const ALL_LIST = buildList(23);
const ALL_LOG = buildLog(23);

export function mockList(page, query, filter = 'all') {
  let rows = ALL_LIST;
  rows = rows.filter((r) => matchesQuery(r, query));
  if (filter !== 'all' && RATING_FILTERS[filter]) rows = rows.filter(RATING_FILTERS[filter]);
  return paginate(rows, page);
}

export function mockLog(page, query, filter = 'all') {
  let rows = ALL_LOG;
  rows = rows.filter((r) => matchesQuery(r, query));
  if (filter !== 'all' && RATING_FILTERS[filter]) rows = rows.filter(RATING_FILTERS[filter]);
  return paginate(rows, page);
}

export function mockEnabled() {
  return process.env.USE_MOCK_DATA !== undefined;
}

export function mockTotal() {
  return hasData ? ALL_LIST.length : 0;
}

// /api/admin/stats 的本地 mock，字段与线上返回保持一致
export function mockStats() {
  if (!hasData) {
    return {
      totalImages: 0, totalViews: 0, pendingReview: 0, approved: 0, blocked: 0,
      todayViews: 0, yesterdayViews: 0, totalLogs: 0,
    };
  }
  const countBy = (pred) => ALL_LIST.filter(pred).length;
  return {
    totalImages: ALL_LIST.length,
    totalViews: ALL_LIST.reduce((acc, r) => acc + r.total, 0),
    pendingReview: countBy(RATING_FILTERS.pending),
    approved: countBy(RATING_FILTERS.approved),
    blocked: countBy(RATING_FILTERS.blocked),
    todayViews: 18,
    yesterdayViews: 14,
    totalLogs: ALL_LOG.length,
  };
}
