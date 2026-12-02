#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pluginDir =
	process.env.FONT_PLUGIN_DIR ||
	path.join(os.homedir(), ".dsh", "profiles", "desktop", "node_modules", "qiaomu-cover-design-dsh");
const pluginPackagePath = path.join(pluginDir, "package.json");
const clientPath = path.join(pluginDir, "client.js");
const outputPath = path.join(projectRoot, "src", "data", "fonts.ts");

if (!fs.existsSync(pluginPackagePath) || !fs.existsSync(clientPath)) {
	console.error(
		`找不到字体插件。请安装 qiaomu-cover-design-dsh，或用 FONT_PLUGIN_DIR 指定插件目录。\n当前路径：${pluginDir}`,
	);
	process.exit(1);
}

const pluginPackage = JSON.parse(fs.readFileSync(pluginPackagePath, "utf8"));
const source = fs.readFileSync(clientPath, "utf8");

function extractArray(name) {
	const marker = `var ${name} = [`;
	const start = source.indexOf(marker);
	if (start < 0) throw new Error(`字体清单中缺少 ${name}`);
	const end = source.indexOf("\n];", start);
	if (end < 0) throw new Error(`无法读取 ${name} 的结束位置`);
	return source.slice(start + marker.length, end);
}

function decodeString(raw) {
	return JSON.parse(`"${raw.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1")}"`);
}

function stringField(line, name) {
	const match = line.match(new RegExp(`\\b${name}: "((?:\\\\.|[^"\\\\])*)"`));
	return match ? decodeString(match[1]) : undefined;
}

function numberField(line, name) {
	const match = line.match(new RegExp(`\\b${name}: (\\d+(?:\\.\\d+)?)`));
	return match ? Number(match[1]) : undefined;
}

function firstLibraryUrl(line) {
	const npm = line.match(/\burls: NPM\("([^"]+)", "([^"]+)"\)/);
	if (npm) return `https://cdn.jsdelivr.net/npm/${npm[1]}/${npm[2]}`;

	const googleFonts = line.match(/\burls: GF\("([^"]+)"\)/);
	if (googleFonts) return `https://cdn.jsdelivr.net/gh/google/fonts@main/${googleFonts[1]}`;

	const firstUrl = line.match(/\burls:\s*[\[`"']+([^`"'\]]+)[`"']/);
	if (firstUrl) return firstUrl[1];

	throw new Error(`无法解析字体下载地址：${line.slice(0, 120)}`);
}

function licenseKind(label) {
	if (label === "OFL" || label.startsWith("OFL-")) return "ofl";
	if (label.includes("个人免费")) return "personal";
	return "commercial";
}

function licenseBadge(kind) {
	if (kind === "ofl") return "OFL";
	if (kind === "personal") return "个人免费";
	return "免费商用";
}

function formatFromFile(file) {
	return path.extname(file).slice(1).toUpperCase();
}

function roundSize(sizeInMb) {
	return Math.round(sizeInMb * 100) / 100;
}

const bundledFonts = JSON.parse(
	`[${extractArray("BUNDLED_FONTS")
		.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1")
		.replace(/,\s*$/, "")}]`,
);
const libraryLines = extractArray("FONT_LIBRARY")
	.split("\n")
	.map((line) => line.trim())
	.filter((line) => line.startsWith("{ id:"));

const fonts = new Map();

for (const font of bundledFonts) {
	const extension = formatFromFile(font.file);
	const bundledUrl = `https://cdn.jsdelivr.net/gh/joeseesun/qiaomu-cover-fonts@1.0.0/fonts/${encodeURIComponent(font.file)}`;
	fonts.set(font.family, {
		id: font.id,
		name: font.family,
		englishName: font.en,
		category: font.mood,
		script: font.cjk ? "cjk" : "latin",
		description: font.zh,
		hint: font.hint,
		license: "ofl",
		licenseLabel: licenseBadge("ofl"),
		licenseNote: font.license,
		downloadUrl: bundledUrl,
		previewUrl: bundledUrl,
		downloadFormat: extension,
		sourceUrl: font.home,
		sizeMb: roundSize(font.bytes / 1024 / 1024),
		previewSizeMb: roundSize(font.bytes / 1024 / 1024),
		isDefault: true,
		inLibrary: false,
		hot: false,
		bundledUrl,
	});
}

for (const line of libraryLines) {
	const id = stringField(line, "id");
	const family = stringField(line, "family");
	if (!id || !family) throw new Error(`字体库条目缺少 id 或 family：${line}`);

	const mood = stringField(line, "mood");
	const rawLicense = stringField(line, "license") || "";
	const kind = licenseKind(rawLicense);
	const downloadUrl = firstLibraryUrl(line);
	const existing = fonts.get(family);
	const libraryFields = {
		id,
		name: family,
		englishName: stringField(line, "en") || family,
		category: mood,
		script: mood === "latin" ? "latin" : "cjk",
		description: stringField(line, "zh") || "",
		hint: stringField(line, "hint") || "",
		license: kind,
		licenseLabel: licenseBadge(kind),
		licenseNote: [rawLicense, stringField(line, "note")].filter(Boolean).join("；"),
		downloadUrl,
		previewUrl: existing?.bundledUrl ?? downloadUrl,
		downloadFormat: (stringField(line, "ext") || "").toUpperCase(),
		sourceUrl: stringField(line, "home") || downloadUrl,
		sizeMb: numberField(line, "mb"),
		previewSizeMb: existing?.previewSizeMb ?? numberField(line, "mb"),
		inLibrary: true,
		hot: /\bhot: true\b/.test(line),
	};

	if (existing) {
		fonts.set(family, {
			...existing,
			...libraryFields,
			isDefault: true,
			bundledUrl: existing.bundledUrl,
		});
	} else {
		fonts.set(family, {
			...libraryFields,
			isDefault: false,
			bundledUrl: undefined,
		});
	}
}

const categoryOrder = ["sans", "serif", "display", "brush", "mono", "latin"];
const categoryMeta = {
	sans: { label: "黑体", english: "Sans" },
	serif: { label: "宋体与衬线", english: "Serif" },
	display: { label: "标题与展示", english: "Display" },
	brush: { label: "手写与书法", english: "Brush" },
	mono: { label: "等宽", english: "Mono" },
	latin: { label: "西文", english: "Latin" },
};

const fontList = [...fonts.values()].sort((a, b) => {
	const categoryDiff = categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category);
	if (categoryDiff) return categoryDiff;
	if (a.isDefault !== b.isDefault) return Number(b.isDefault) - Number(a.isDefault);
	if (a.hot !== b.hot) return Number(b.hot) - Number(a.hot);
	return a.name.localeCompare(b.name, "zh-CN");
});

const categories = categoryOrder.map((id) => ({
	id,
	...categoryMeta[id],
	count: fontList.filter((font) => font.category === id).length,
}));

const fontsById = new Map([...fonts.values()].map((font) => [font.id, font]));

const packs = extractArray("FONT_PACKS")
	.split("\n")
	.map((line) => line.trim())
	.filter((line) => line.startsWith("{ id:"))
	.map((line) => {
		const idsMatch = line.match(/\bids: \[([^\]]+)\]/);
		if (!idsMatch) throw new Error(`字体包缺少 ids：${line}`);
		const ids = JSON.parse(`[${idsMatch[1]}]`);
		return {
			id: stringField(line, "id"),
			name: stringField(line, "zh"),
			englishName: stringField(line, "en"),
			description: stringField(line, "desc"),
			fonts: ids.map((id) => fontsById.get(id)?.name).filter(Boolean),
		};
	});

const ZSFT_ALL = "https://fontsapi.zeoseven.com/opendata/all";
const ZSFT_MAP = "https://fontsapi.zeoseven.com/opendata/format-map";

const normalizeName = (value) =>
	String(value || "")
		.toLowerCase()
		.replace(/[\s\-_·—–、。.'’"“”《》()（）/\\]+/g, "");

const hasWeightToken = (value) =>
	/\b(bold|heavy|black|light|medium|italic|oblique|thin|semibold|extra bold)\b/i.test(String(value || ""));

/** 把内置字体对上 ZSFT 的同名字体，写入可引用的 CDN 地址；带字重后缀的不做猜测匹配。 */
const attachZsftLinks = async () => {
	let list;
	let map;
	try {
		const [listResponse, mapResponse] = await Promise.all([
			fetch(ZSFT_ALL, { headers: { "user-agent": "astro-blog-font-sync/1.0" }, signal: AbortSignal.timeout(60000) }),
			fetch(ZSFT_MAP, { headers: { "user-agent": "astro-blog-font-sync/1.0" }, signal: AbortSignal.timeout(60000) }),
		]);
		if (!listResponse.ok || !mapResponse.ok) throw new Error(`HTTP ${listResponse.status}/${mapResponse.status}`);
		list = await listResponse.json();
		map = await mapResponse.json();
		if (!Array.isArray(list) || typeof map !== "object" || map === null) throw new Error("结构不符");
	} catch (error) {
		console.warn(`未能获取 ZSFT 索引，本次不写入 CDN 链接：${error instanceof Error ? error.message : error}`);
		return 0;
	}

	const index = new Map();
	for (const entry of list) {
		for (const key of [entry?.name, ...(Array.isArray(entry?.nick) ? entry.nick : [])]) {
			const normalized = normalizeName(key);
			if (!normalized || index.has(normalized)) continue;
			index.set(normalized, entry);
		}
	}

	let matched = 0;
	for (const font of fontList) {
		if (hasWeightToken(font.name) || hasWeightToken(font.englishName)) continue;
		const hit = [font.name, font.englishName].map(normalizeName).map((key) => index.get(key)).find(Boolean);
		if (!hit) continue;
		const method = map[hit.id] === "woff2" ? "woff2" : "css";
		font.zsft = {
			id: String(hit.id),
			name: String(hit.name),
			method,
			cssUrl: `https://fontsapi.zeoseven.com/${hit.id}/main/result.css`,
			woff2Url: `https://fontsapi.zeoseven.com/${hit.id}/main.woff2`,
		};
		matched += 1;
	}
	return matched;
};

const zsftMatched = await attachZsftLinks();

const library = {
	source: {
		plugin: pluginPackage.name,
		version: pluginPackage.version,
		fontLibraryVersion: "1.0.0",
		repository: "https://github.com/joeseesun/qiaomu-cover-design-dsh",
		fontRepository: "https://github.com/joeseesun/qiaomu-cover-fonts",
		note: "由本地字体插件的默认字体与字体库合并生成；同名字体保留一条记录。",
	},
	categories,
	fonts: fontList,
	packs,
};

const banner = `// 由 scripts/sync-builtin-fonts.mjs 生成，请勿手工修改。\n// 数据来源：本地字体插件 v${pluginPackage.version}。\n\n`;
const types = `export type FontCategory = "sans" | "serif" | "display" | "brush" | "mono" | "latin";\nexport type FontScript = "cjk" | "latin";\nexport type FontLicense = "ofl" | "commercial" | "personal";\n\nexport interface FontEntry {\n\tid: string;\n\tname: string;\n\tenglishName: string;\n\tcategory: FontCategory;\n\tscript: FontScript;\n\tdescription: string;\n\thint: string;\n\tlicense: FontLicense;\n\tlicenseLabel: string;\n\tlicenseNote: string;\n\tdownloadUrl: string;\n\tpreviewUrl: string;\n\tdownloadFormat: string;\n\tsourceUrl: string;\n\tsizeMb?: number;\n\tpreviewSizeMb?: number;\n\tzsft?: {\n\t\tid: string;\n\t\tname: string;\n\t\tmethod: "css" | "woff2";\n\t\tcssUrl: string;\n\t\twoff2Url: string;\n\t};\n\tisDefault: boolean;\n\tinLibrary: boolean;\n\thot: boolean;\n\tbundledUrl?: string;\n}\n\nexport interface FontPack {\n\tid: string;\n\tname: string;\n\tenglishName: string;\n\tdescription: string;\n\tfonts: string[];\n}\n\nexport interface FontLibrary {\n\tsource: {\n\t\tplugin: string;\n\t\tversion: string;\n\t\tfontLibraryVersion: string;\n\t\trepository: string;\n\t\tfontRepository: string;\n\t\tnote: string;\n\t};\n\tcategories: Array<{\n\t\tid: FontCategory;\n\t\tlabel: string;\n\t\tenglish: string;\n\t\tcount: number;\n\t}>;\n\tfonts: FontEntry[];\n\tpacks: FontPack[];\n}\n\n`;

fs.writeFileSync(outputPath, `${banner}${types}export const fontLibrary: FontLibrary = ${JSON.stringify(library, null, 2)};\n`);
console.log(
	`已生成 ${path.relative(projectRoot, outputPath)}：${fontList.length} 个字体选项，${bundledFonts.length} 个默认字体，${libraryLines.length} 个字体库条目，${packs.length} 个字体包，${zsftMatched} 款对上 ZSFT CDN。`,
);
