import type { APIRoute } from "astro";
import { fontLibrary } from "../data/fonts";

/**
 * 字体库的机器可读发布格式。
 *
 * astro-blog-api 的 MCP 字体服务按以下地址读取本文件：
 *   <站点地址>/fonts.json
 * 因此这里只做稳定序列化，字段与 src/data/fonts.ts 保持一致；
 * 修改结构时同步升级 schemaVersion 并更新 MCP 服务的校验逻辑。
 */
export const GET: APIRoute = () => {
	const payload = {
		schemaVersion: 1,
		source: fontLibrary.source,
		categories: fontLibrary.categories,
		fonts: fontLibrary.fonts,
		packs: fontLibrary.packs,
	};

	return new Response(JSON.stringify(payload), {
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			// 字体清单只在 sync:fonts 后变化，允许 CDN 与 MCP 服务缓存十分钟。
			"Cache-Control": "public, max-age=600",
			"Access-Control-Allow-Origin": "*",
		},
	});
};
