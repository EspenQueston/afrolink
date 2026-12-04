-- 0013_guangdong_province_cities.sql
-- Extends AfroLink from Guangzhou–Foshan corridor to the full Guangdong Province sourcing belt:
-- Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing.

ALTER TABLE public.cities
  DROP CONSTRAINT IF EXISTS cities_code_check;

ALTER TABLE public.cities
  ADD CONSTRAINT cities_code_check
  CHECK (code IN ('guangzhou', 'foshan', 'shenzhen', 'dongguan', 'zhongshan', 'zhaoqing'));

INSERT INTO public.cities (code, name_fr, name_en, name_zh, center_location)
VALUES
  ('shenzhen', 'Shenzhen', 'Shenzhen', '深圳市', extensions.ST_GeogFromText('SRID=4326;POINT(114.0579 22.5431)')),
  ('dongguan', 'Dongguan', 'Dongguan', '东莞市', extensions.ST_GeogFromText('SRID=4326;POINT(113.7518 23.0207)')),
  ('zhongshan', 'Zhongshan', 'Zhongshan', '中山市', extensions.ST_GeogFromText('SRID=4326;POINT(113.3926 22.5176)')),
  ('zhaoqing', 'Zhaoqing', 'Zhaoqing', '肇庆市', extensions.ST_GeogFromText('SRID=4326;POINT(112.7341 23.3324)'))
ON CONFLICT (code) DO UPDATE SET
  name_fr = EXCLUDED.name_fr,
  name_en = EXCLUDED.name_en,
  name_zh = EXCLUDED.name_zh;

INSERT INTO public.districts (id, city_code, slug, name_fr, name_en, name_zh, center_location)
VALUES
  ('11111111-1111-4111-8111-111111111106', 'guangzhou', 'guangzhou-yuexiu', 'Yuexiu', 'Yuexiu', '越秀区', extensions.ST_GeogFromText('SRID=4326;POINT(113.2555 23.1195)')),
  ('11111111-1111-4111-8111-111111111107', 'guangzhou', 'guangzhou-liwan', 'Liwan', 'Liwan', '荔湾区', extensions.ST_GeogFromText('SRID=4326;POINT(113.2435 23.1145)')),
  ('11111111-1111-4111-8111-111111111108', 'guangzhou', 'guangzhou-haizhu', 'Haizhu (Zhongda)', 'Haizhu (Zhongda)', '海珠区（中大）', extensions.ST_GeogFromText('SRID=4326;POINT(113.2965 23.0928)')),
  ('11111111-1111-4111-8111-111111111109', 'guangzhou', 'guangzhou-tianhe', 'Tianhe (Shahe / Gangding)', 'Tianhe (Shahe / Gangding)', '天河区（沙河/岗顶）', extensions.ST_GeogFromText('SRID=4326;POINT(113.3210 23.1538)')),
  ('11111111-1111-4111-8111-111111111110', 'guangzhou', 'guangzhou-baiyun', 'Baiyun', 'Baiyun', '白云区', extensions.ST_GeogFromText('SRID=4326;POINT(113.2580 23.1680)')),
  ('11111111-1111-4111-8111-111111111111', 'guangzhou', 'guangzhou-panyu', 'Panyu (Shaxi)', 'Panyu (Shaxi)', '番禺区（沙溪）', extensions.ST_GeogFromText('SRID=4326;POINT(113.3145 23.0462)')),
  ('11111111-1111-4111-8111-111111111112', 'guangzhou', 'guangzhou-zengcheng', 'Zengcheng (Xintang)', 'Zengcheng (Xintang)', '增城区（新塘）', extensions.ST_GeogFromText('SRID=4326;POINT(113.6120 23.1285)')),
  ('11111111-1111-4111-8111-111111111113', 'guangzhou', 'guangzhou-huadu', 'Huadu', 'Huadu', '花都区', extensions.ST_GeogFromText('SRID=4326;POINT(113.2203 23.4040)')),
  ('11111111-1111-4111-8111-111111111114', 'foshan', 'foshan-shunde', 'Shunde (Lecong)', 'Shunde (Lecong)', '顺德区（乐从）', extensions.ST_GeogFromText('SRID=4326;POINT(113.0972 22.9564)')),
  ('11111111-1111-4111-8111-111111111115', 'foshan', 'foshan-chancheng', 'Chancheng', 'Chancheng', '禅城区', extensions.ST_GeogFromText('SRID=4326;POINT(113.0760 23.0095)')),
  ('11111111-1111-4111-8111-111111111116', 'foshan', 'foshan-nanhai', 'Nanhai (Dali / Pingzhou)', 'Nanhai (Dali / Pingzhou)', '南海区（大沥/平洲）', extensions.ST_GeogFromText('SRID=4326;POINT(113.1580 23.0810)')),
  ('11111111-1111-4111-8111-111111111117', 'shenzhen', 'shenzhen-futian', 'Futian (Huaqiangbei)', 'Futian (Huaqiangbei)', '福田区（华强北）', extensions.ST_GeogFromText('SRID=4326;POINT(114.0865 22.5465)')),
  ('11111111-1111-4111-8111-111111111118', 'shenzhen', 'shenzhen-luohu', 'Luohu (Shuibei / Port)', 'Luohu (Shuibei / Port)', '罗湖区（水贝/口岸）', extensions.ST_GeogFromText('SRID=4326;POINT(114.1292 22.5648)')),
  ('11111111-1111-4111-8111-111111111119', 'shenzhen', 'shenzhen-longgang', 'Longgang (Buji)', 'Longgang (Buji)', '龙岗区（布吉）', extensions.ST_GeogFromText('SRID=4326;POINT(114.1190 22.6050)')),
  ('11111111-1111-4111-8111-111111111120', 'dongguan', 'dongguan-humen', 'Humen', 'Humen', '虎门镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.6710 22.8190)')),
  ('11111111-1111-4111-8111-111111111121', 'dongguan', 'dongguan-houjie', 'Houjie', 'Houjie', '厚街镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.6725 22.9365)')),
  ('11111111-1111-4111-8111-111111111122', 'dongguan', 'dongguan-changan', 'Chang''an', 'Chang''an', '长安镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.8020 22.8115)')),
  ('11111111-1111-4111-8111-111111111123', 'dongguan', 'dongguan-changping', 'Changping', 'Changping', '常平镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.9935 22.9765)')),
  ('11111111-1111-4111-8111-111111111124', 'dongguan', 'dongguan-zhangmutou', 'Zhangmutou', 'Zhangmutou', '樟木头镇', extensions.ST_GeogFromText('SRID=4326;POINT(114.0725 22.9055)')),
  ('11111111-1111-4111-8111-111111111125', 'zhongshan', 'zhongshan-guzhen', 'Guzhen (Lighting Capital)', 'Guzhen (Lighting Capital)', '古镇（中国灯都）', extensions.ST_GeogFromText('SRID=4326;POINT(113.1840 22.6165)')),
  ('11111111-1111-4111-8111-111111111126', 'zhongshan', 'zhongshan-shaxi', 'Shaxi', 'Shaxi', '沙溪镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.3290 22.5210)')),
  ('11111111-1111-4111-8111-111111111127', 'zhongshan', 'zhongshan-xiaolan', 'Xiaolan', 'Xiaolan', '小榄镇', extensions.ST_GeogFromText('SRID=4326;POINT(113.2440 22.6680)')),
  ('11111111-1111-4111-8111-111111111128', 'zhaoqing', 'zhaoqing-sihui', 'Sihui (Jade Hub)', 'Sihui (Jade Hub)', '四会市（玉器）', extensions.ST_GeogFromText('SRID=4326;POINT(112.7341 23.3324)'))
ON CONFLICT (slug) DO NOTHING;
