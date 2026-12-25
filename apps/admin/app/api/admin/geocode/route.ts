import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const geocodeSchema = z.object({
  address: z.string().trim().min(2).max(300),
  cityCode: z.string().trim().max(40).optional()
});

// Accurate Guangdong district / wholesale hub coordinates fallback
const GUANGDONG_HUB_COORDS: ReadonlyArray<{
  patterns: string[];
  lat: number;
  lng: number;
  label: string;
}> = [
  { patterns: ['小北', 'xiaobei'], lat: 23.1356, lng: 113.2758, label: 'Yuexiu · Xiaobei' },
  { patterns: ['三元里', 'sanyuanli'], lat: 23.1604, lng: 113.2571, label: 'Baiyun · Sanyuanli' },
  { patterns: ['下塘西', 'xiatang'], lat: 23.1496, lng: 113.2741, label: 'Yuexiu · Xiatang West' },
  { patterns: ['越秀', 'yuexiu', '站南', '白马', 'baima'], lat: 23.1462, lng: 113.2578, label: 'Guangzhou · Yuexiu' },
  { patterns: ['白云', 'baiyun', '石井', 'shijing', '增槎'], lat: 23.1985, lng: 113.2414, label: 'Guangzhou · Baiyun' },
  { patterns: ['荔湾', 'liwan', '十三行', 'shisanhang', '上下九'], lat: 23.1145, lng: 113.2496, label: 'Guangzhou · Liwan' },
  { patterns: ['天河', 'tianhe', '沙河', 'shahe'], lat: 23.1489, lng: 113.3182, label: 'Guangzhou · Tianhe' },
  { patterns: ['海珠', 'haizhu', '中大', 'zhongda', '琶洲', 'pazhou'], lat: 23.0958, lng: 113.3174, label: 'Guangzhou · Haizhu' },
  { patterns: ['番禺', 'panyu'], lat: 22.9377, lng: 113.3842, label: 'Guangzhou · Panyu' },
  { patterns: ['花都', 'huadu', '狮岭', 'shiling'], lat: 23.4388, lng: 113.1793, label: 'Guangzhou · Huadu' },
  { patterns: ['华强北', 'huaqiangbei', '福田', 'futian'], lat: 22.5469, lng: 114.0866, label: 'Shenzhen · Futian' },
  { patterns: ['罗湖', 'luohu'], lat: 22.5484, lng: 114.1317, label: 'Shenzhen · Luohu' },
  { patterns: ['南山', 'nanshan'], lat: 22.5333, lng: 113.9304, label: 'Shenzhen · Nanshan' },
  { patterns: ['宝安', 'baoan', 'bao\'an'], lat: 22.5551, lng: 113.8831, label: 'Shenzhen · Baoan' },
  { patterns: ['龙岗', 'longgang'], lat: 22.7199, lng: 114.2477, label: 'Shenzhen · Longgang' },
  { patterns: ['乐从', 'lecong', '顺德', 'shunde'], lat: 22.9566, lng: 113.0956, label: 'Foshan · Shunde/Lecong' },
  { patterns: ['南海', 'nanhai', '大沥', 'dali'], lat: 23.0811, lng: 113.1428, label: 'Foshan · Nanhai' },
  { patterns: ['禅城', 'chancheng'], lat: 23.0094, lng: 113.1225, label: 'Foshan · Chancheng' },
  { patterns: ['虎门', 'humen'], lat: 22.8174, lng: 113.6713, label: 'Dongguan · Humen' },
  { patterns: ['厚街', 'houjie'], lat: 22.9357, lng: 113.6725, label: 'Dongguan · Houjie' },
  { patterns: ['东城', 'dongcheng', '南城', 'nancheng'], lat: 23.0207, lng: 113.7518, label: 'Dongguan · Central' },
  { patterns: ['古镇', 'guzhen', '小榄', 'xiaolan'], lat: 22.6145, lng: 113.1846, label: 'Zhongshan · Guzhen' },
  { patterns: ['端州', 'duanzhou', '高要', 'gaoyao'], lat: 23.0518, lng: 112.4785, label: 'Zhaoqing · Duanzhou' }
];

/**
 * POST /api/admin/geocode
 * Automatically resolves WGS-84 latitude & longitude from a Chinese/English address.
 */
export async function POST(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    const { address, cityCode } = geocodeSchema.parse(await parseAdminJsonBody(request));
    const cityMeta = GUANGDONG_CITIES.find((c) => c.code === cityCode);
    const query = cityMeta && !address.toLowerCase().includes(cityMeta.name.toLowerCase()) && !address.includes(cityMeta.zhName)
      ? `${address}, ${cityMeta.name}, Guangdong, China`
      : `${address}, Guangdong, China`;

    // 1. Try OpenStreetMap Nominatim with short timeout
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
        {
          headers: { 'User-Agent': 'AfroLink-Admin/1.0 (ops@afrolink.app)' },
          signal: controller.signal
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const rows = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
        const first = rows[0];
        if (first?.lat && first?.lon) {
          const lat = Number.parseFloat(first.lat);
          const lng = Number.parseFloat(first.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return adminJsonResponse(
              {
                lat: Number(lat.toFixed(6)),
                lng: Number(lng.toFixed(6)),
                source: 'nominatim',
                label: first.display_name ?? address
              },
              200,
              { 'X-Request-Id': ctx.requestId }
            );
          }
        }
      }
    } catch {
      // Fall through to deterministic Guangdong hub lookup
    }

    // 2. Deterministic Guangdong district/hub match
    const lower = address.toLowerCase();
    for (const hub of GUANGDONG_HUB_COORDS) {
      if (hub.patterns.some((p) => lower.includes(p.toLowerCase()))) {
        return adminJsonResponse(
          { lat: hub.lat, lng: hub.lng, source: 'district_match', label: hub.label },
          200,
          { 'X-Request-Id': ctx.requestId }
        );
      }
    }

    // 3. Fallback to selected Guangdong city center
    const fallback = cityMeta?.center ?? { lat: 23.1291, lng: 113.2644 };
    return adminJsonResponse(
      {
        lat: fallback.lat,
        lng: fallback.lng,
        source: 'city_center',
        label: cityMeta ? `${cityMeta.name} center` : 'Guangzhou center'
      },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
