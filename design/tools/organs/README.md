# Органи от Sketchfab (CC BY) → site/m/org_<id>.txt

1. Търсене/теглене: API `https://api.sketchfab.com/v3/search?type=models&downloadable=true&license=by&q=…`, после `/v3/models/<uid>/download` → `glb.url` (токенът е в средата като network secret за api.sketchfab.com; хостове media.sketchfab.com и sketchfab-prod-media.s3.amazonaws.com са разрешени).
2. Олекотяване: `node shrink.mjs in.glb out.glb <ratio> 1024` (dedup, weld, simplify, JPEG ≤1024, маха KHR_materials_specular).
3. Без зелено/жълто: `node recolor.mjs in.glb out.glb` (hue 30–175° → винено/розово в baseColor текстурите и факторите).
4. Проверка: `node stat.mjs out.glb`; `base64 -w0 out.glb > site/m/org_<id>.txt`; добави в `ORG.meta` (site/js/organs.js) с автор и линк.
5. Реалистичност: снимка в сцената с `ORG.env/ORG.load/ORG.frame` и `design/tools/realism-review.sh`.
Зависимости (в отделна папка): `npm i @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer sharp`.
